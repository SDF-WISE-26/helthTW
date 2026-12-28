import { and, eq } from "drizzle-orm";
import { DatabaseError } from "pg";
import { sendNotification as sendWebPush, WebPushError } from "web-push";
import type { z } from "zod";
import { db } from "../../db";
import { pushSubscriptionsTable } from "../../db/schema";
import { env } from "../../lib/env";
import { ApiError } from "../../lib/errors";
import type { pushSubscriptionSchema } from "./push.schemas";

export async function savePushSubscription(
  accountId: string,
  sessionId: string,
  { endpoint, keys }: z.output<typeof pushSubscriptionSchema>,
) {
  try {
    const [saved] = await db
      .insert(pushSubscriptionsTable)
      .values({ accountId, sessionId, endpoint, ...keys })
      .onConflictDoUpdate({
        target: pushSubscriptionsTable.sessionId,
        set: { endpoint, ...keys },
        setWhere: eq(pushSubscriptionsTable.accountId, accountId),
      })
      .returning({ id: pushSubscriptionsTable.id });
    if (!saved) throw new ApiError(401, "account_required", "Account required");
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const cause = error instanceof Error ? error.cause : undefined;
    if (cause instanceof DatabaseError) {
      // Another device's endpoint is never reassigned by this request.
      if (cause.code === "23505" && cause.constraint === "push_subscriptions_endpoint_key") {
        throw new ApiError(
          409,
          "push_subscription_conflict",
          "Push subscription already registered",
        );
      }
      // The session or account may have been deleted after requireAccount ran.
      if (cause.code === "23503") {
        throw new ApiError(401, "account_required", "Account required");
      }
    }
    // Drizzle errors contain query parameters: do not expose or log subscription secrets.
    throw new ApiError(500, "internal_error", "Could not store push subscription");
  }
}

export type PushMessage = {
  title: string;
  body?: string;
  url?: string;
};

function getVapidDetails() {
  const {
    VAPID_SUBJECT: subject,
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
  } = env;
  if (!subject || !publicKey || !privateKey) {
    throw new ApiError(503, "push_unavailable", "Web Push is not configured");
  }
  return { subject, publicKey, privateKey };
}

export function getPushConfiguration() {
  const { publicKey } = getVapidDetails();
  return { publicKey };
}

// Subscriptions are caller-supplied URLs. Only contact supported browser push services.
function isBrowserPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.hash &&
      (!url.port || url.port === "443") &&
      (url.hostname === "fcm.googleapis.com" ||
        url.hostname === "updates.push.services.mozilla.com" ||
        url.hostname.endsWith(".push.apple.com"))
    );
  } catch {
    return false;
  }
}

// Internal API for features: accepted means the push service accepted the message,
// not that the device displayed it. Features can set TTL in seconds; otherwise web-push's default applies.
export async function sendNotification(
  accountId: string,
  message: PushMessage,
  { ttl }: { ttl?: number } = {},
) {
  const vapidDetails = getVapidDetails();
  if (ttl !== undefined && (!Number.isSafeInteger(ttl) || ttl < 0)) {
    throw new ApiError(400, "invalid_push_ttl", "Push TTL must be a non-negative integer");
  }
  const payload = JSON.stringify({ title: message.title, body: message.body, url: message.url });
  // 4096-byte Web Push body minus aes128gcm encryption overhead (RFC 8291, section 4).
  if (Buffer.byteLength(payload, "utf8") > 3993) {
    throw new ApiError(400, "push_payload_too_large", "Push message is too large");
  }

  try {
    const subscriptions = await db
      .select({
        id: pushSubscriptionsTable.id,
        endpoint: pushSubscriptionsTable.endpoint,
        p256dh: pushSubscriptionsTable.p256dh,
        auth: pushSubscriptionsTable.auth,
      })
      .from(pushSubscriptionsTable)
      .where(eq(pushSubscriptionsTable.accountId, accountId));
    const result = { accepted: 0, expired: 0, failed: 0 };

    for (const subscription of subscriptions) {
      const { id, endpoint, p256dh, auth } = subscription;
      if (!isBrowserPushEndpoint(endpoint)) {
        console.error("Push failed: unsupported push service");
        result.failed++;
        continue;
      }
      try {
        await sendWebPush({ endpoint, keys: { p256dh, auth } }, payload, {
          vapidDetails,
          timeout: 10_000,
          TTL: ttl,
        });
        result.accepted++;
      } catch (error) {
        if (
          error instanceof WebPushError &&
          (error.statusCode === 404 || error.statusCode === 410)
        ) {
          try {
            // A late failure for an old subscription must not remove its newer replacement.
            await db
              .delete(pushSubscriptionsTable)
              .where(
                and(
                  eq(pushSubscriptionsTable.id, id),
                  eq(pushSubscriptionsTable.accountId, accountId),
                  eq(pushSubscriptionsTable.endpoint, endpoint),
                  eq(pushSubscriptionsTable.p256dh, p256dh),
                  eq(pushSubscriptionsTable.auth, auth),
                ),
              );
            result.expired++;
          } catch {
            console.error("Push failed: could not delete an expired subscription");
            result.failed++;
          }
        } else {
          // Never the error object: it carries the endpoint and the push service's response.
          const reason =
            error instanceof WebPushError
              ? `HTTP ${error.statusCode}`
              : error instanceof Error
                ? error.message
                : "unknown error";
          console.error(`Push failed: ${reason}`);
          result.failed++;
        }
      }
    }
    return result;
  } catch {
    // Neither database nor provider error objects may expose endpoints, keys or message content.
    throw new ApiError(500, "internal_error", "Could not load push subscriptions");
  }
}

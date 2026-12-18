import { eq } from "drizzle-orm";
import { DatabaseError } from "pg";
import type { z } from "zod";
import { db } from "../../db";
import { pushSubscriptionsTable } from "../../db/schema";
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

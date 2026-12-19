import "dotenv/config";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  generateVAPIDKeys,
  sendNotification as sendWebPush,
  setVapidDetails,
  WebPushError,
  type PushSubscription,
} from "web-push";
import { accountsTable, pushSubscriptionsTable, sessionsTable } from "../../db/schema";

// Keep real key generation and WebPushError, but never contact a push service.
vi.mock("web-push", async (importOriginal) => ({
  ...(await importOriginal<typeof import("web-push")>()),
  sendNotification: vi.fn(),
  setVapidDetails: vi.fn(),
}));

// An ordinary DATABASE_URL must never enable these integration tests.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
const { env } = await import("../../lib/env");
const { db } = await import("../../db");
const { sendNotification } = await import("./push.service");

const originalVapid = {
  VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: env.VAPID_SUBJECT,
};
const accepted = { statusCode: 201, headers: {}, body: "" };
const message = {
  title: "Erinnerung",
  body: "Dein Fragebogen ist bereit.",
  url: "/questionnaires",
};
const webPush = vi.mocked(sendWebPush);
const ownedAccounts: string[] = [];

beforeEach(() => {
  const keys = generateVAPIDKeys();
  Object.assign(env, {
    VAPID_PUBLIC_KEY: keys.publicKey,
    VAPID_PRIVATE_KEY: keys.privateKey,
    VAPID_SUBJECT: "mailto:push@example.test",
  });
  webPush.mockReset().mockResolvedValue(accepted);
  vi.mocked(setVapidDetails).mockClear();
});

afterEach(() => {
  Object.assign(env, originalVapid);
  vi.restoreAllMocks();
  expect(setVapidDetails).not.toHaveBeenCalled();
});

afterAll(async () => {
  try {
    // Account deletion cascades only to fixtures owned by this file.
    if (ownedAccounts.length) {
      await db.delete(accountsTable).where(inArray(accountsTable.id, ownedAccounts));
    }
  } finally {
    await db.$client.end();
  }
});

const subscription = (host = "fcm.googleapis.com"): PushSubscription => {
  const key = createECDH("prime256v1");
  key.generateKeys();
  return {
    endpoint: `https://${host}/push/${randomUUID()}`,
    keys: {
      p256dh: key.getPublicKey().toString("base64url"),
      auth: randomBytes(16).toString("base64url"),
    },
  };
};

const account = async () => {
  const [created] = await db.insert(accountsTable).values({}).returning({ id: accountsTable.id });
  ownedAccounts.push(created!.id);
  return created!.id;
};

const device = async (accountId?: string, details = subscription()) => {
  accountId ??= await account();
  const [session] = await db
    .insert(sessionsTable)
    .values({ accountId, tokenHash: randomBytes(32).toString("hex") })
    .returning({ id: sessionsTable.id });
  const [row] = await db
    .insert(pushSubscriptionsTable)
    .values({ accountId, sessionId: session!.id, endpoint: details.endpoint, ...details.keys })
    .returning();
  return row!;
};

const saved = (accountId: string) =>
  db
    .select()
    .from(pushSubscriptionsTable)
    .where(eq(pushSubscriptionsTable.accountId, accountId))
    .orderBy(pushSubscriptionsTable.id);

const pushError = (status: number, endpoint: string) =>
  new WebPushError("Push service rejected request", status, {}, "", endpoint);

const forbidDatabase = () =>
  vi.spyOn(db, "select").mockImplementation(() => {
    throw new Error("Validation must finish before querying the database");
  });

describe("push sender validation", () => {
  it.each(["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const)(
    "rejects missing %s before database or network access",
    async (field) => {
      const select = forbidDatabase();
      env[field] = undefined;

      await expect(sendNotification(randomUUID(), message)).rejects.toMatchObject({
        status: 503,
        code: "push_unavailable",
      });

      expect(select).not.toHaveBeenCalled();
      expect(webPush).not.toHaveBeenCalled();
    },
  );

  it("rejects payloads over 3993 UTF-8 bytes before database or network access", async () => {
    const select = forbidDatabase();
    const oversized = { title: "ä".repeat(1991) };
    expect(Buffer.byteLength(JSON.stringify(oversized), "utf8")).toBe(3994);

    await expect(sendNotification(randomUUID(), oversized)).rejects.toMatchObject({
      status: 400,
      code: "push_payload_too_large",
    });

    expect(select).not.toHaveBeenCalled();
    expect(webPush).not.toHaveBeenCalled();
  });

  it.each([-1, 0.5, NaN, Infinity])("rejects invalid TTL %s before querying", async (ttl) => {
    const select = forbidDatabase();

    await expect(sendNotification(randomUUID(), message, { ttl })).rejects.toMatchObject({
      status: 400,
      code: "invalid_push_ttl",
    });

    expect(select).not.toHaveBeenCalled();
    expect(webPush).not.toHaveBeenCalled();
  });
});

it("does not expose database errors or attempt delivery when loading subscriptions fails", async () => {
  vi.spyOn(db, "select").mockImplementation(() => {
    throw new Error("Database failure containing private subscription details");
  });

  const outcome = sendNotification(randomUUID(), message);
  await expect(outcome).rejects.toMatchObject({
    status: 500,
    code: "internal_error",
    message: "Could not load push subscriptions",
  });
  await expect(outcome).rejects.not.toHaveProperty("cause");
  expect(webPush).not.toHaveBeenCalled();
});

describe.skipIf(!hasDb)("push sender in the database", () => {
  it.each([undefined, 0, 60])(
    "sends only to the person's devices with per-call VAPID details and TTL %s",
    async (ttl) => {
      const owner = await account();
      const devices = [];
      for (const host of [
        "fcm.googleapis.com:443",
        "updates.push.services.mozilla.com",
        "web.push.apple.com",
      ]) {
        devices.push(await device(owner, subscription(host)));
      }
      const other = await device();

      expect(
        await sendNotification(owner, message, ttl === undefined ? undefined : { ttl }),
      ).toEqual({
        accepted: 3,
        expired: 0,
        failed: 0,
      });

      expect(webPush).toHaveBeenCalledTimes(3);
      for (const row of devices) {
        expect(webPush).toHaveBeenCalledWith(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify(message),
          {
            timeout: 10_000,
            vapidDetails: {
              subject: env.VAPID_SUBJECT,
              publicKey: env.VAPID_PUBLIC_KEY,
              privateKey: env.VAPID_PRIVATE_KEY,
            },
            ...(ttl === undefined ? {} : { TTL: ttl }),
          },
        );
      }
      expect(await saved(other.accountId)).toEqual([other]);
      expect(await saved(owner)).toEqual(devices);
    },
  );

  it("returns empty counts when the person has no subscriptions", async () => {
    expect(await sendNotification(await account(), message)).toEqual({
      accepted: 0,
      expired: 0,
      failed: 0,
    });
    expect(webPush).not.toHaveBeenCalled();
  });

  it("accepts a payload of exactly 3993 UTF-8 bytes", async () => {
    const current = await device();
    const largest = { title: `${"ä".repeat(1990)}a` };
    expect(Buffer.byteLength(JSON.stringify(largest), "utf8")).toBe(3993);

    expect(await sendNotification(current.accountId, largest)).toEqual({
      accepted: 1,
      expired: 0,
      failed: 0,
    });
    expect(webPush.mock.calls[0]?.[1]).toBe(JSON.stringify(largest));
  });

  it.each([404, 410])("removes only the expired subscription after HTTP %s", async (status) => {
    const expired = await device();
    const healthy = await device(expired.accountId);
    const other = await device();
    webPush.mockImplementation(async ({ endpoint }) => {
      if (endpoint === expired.endpoint) throw pushError(status, endpoint);
      return accepted;
    });

    expect(await sendNotification(expired.accountId, message)).toEqual({
      accepted: 1,
      expired: 1,
      failed: 0,
    });
    expect(webPush).toHaveBeenCalledTimes(2);
    expect(await saved(expired.accountId)).toEqual([healthy]);
    expect(await saved(other.accountId)).toEqual([other]);
  });

  it("continues delivery and counts a failure when expired subscription cleanup fails", async () => {
    const expired = await device();
    await device(expired.accountId);
    const before = await saved(expired.accountId);
    vi.spyOn(db, "delete").mockImplementationOnce(() => {
      throw new Error("Database unavailable during cleanup");
    });
    webPush.mockImplementation(async ({ endpoint }) => {
      if (endpoint === expired.endpoint) throw pushError(410, endpoint);
      return accepted;
    });

    expect(await sendNotification(expired.accountId, message)).toEqual({
      accepted: 1,
      expired: 0,
      failed: 1,
    });
    expect(webPush).toHaveBeenCalledTimes(2);
    expect(await saved(expired.accountId)).toEqual(before);
  });

  it("keeps rejected and unreachable subscriptions and continues to the next device", async () => {
    const owner = await account();
    const errors = new Map<string, Error>();
    for (const status of [401, 403, 429, 500, 503]) {
      const row = await device(owner);
      errors.set(row.endpoint, pushError(status, row.endpoint));
    }
    for (const reason of ["Connection reset", "Socket timeout"]) {
      const row = await device(owner);
      errors.set(row.endpoint, new Error(reason));
    }
    await device(owner);
    const before = await saved(owner);
    webPush.mockImplementation(async ({ endpoint }) => {
      const error = errors.get(endpoint);
      if (error) throw error;
      return accepted;
    });

    expect(await sendNotification(owner, message)).toEqual({ accepted: 1, expired: 0, failed: 7 });
    expect(webPush).toHaveBeenCalledTimes(8);
    expect(await saved(owner)).toEqual(before);
  });

  it("keeps unsafe or unsupported endpoints without sending to them", async () => {
    const owner = await account();
    const blocked = [
      "not a URL",
      "http://fcm.googleapis.com/push/a",
      "https://fcm.googleapis.com:8443/push/a",
      "https://user:password@fcm.googleapis.com/push/a",
      "https://fcm.googleapis.com/push/a#fragment",
      "https://localhost/push/a",
      "https://127.0.0.1/push/a",
      "https://[::1]/push/a",
      "https://push.example.test/a",
      "https://push.apple.com/a",
      "https://fcm.googleapis.com.evil.test/a",
      "https://updates.push.services.mozilla.com.evil.test/a",
      "https://web.push.apple.com.evil.test/a",
      "https://evilpush.apple.com/a",
    ];
    for (const endpoint of blocked) {
      await device(owner, { ...subscription(), endpoint });
    }
    const healthy = await device(owner);
    const before = await saved(owner);

    expect(await sendNotification(owner, message)).toEqual({
      accepted: 1,
      expired: 0,
      failed: blocked.length,
    });
    expect(webPush).toHaveBeenCalledTimes(1);
    expect(webPush.mock.calls[0]?.[0].endpoint).toBe(healthy.endpoint);
    expect(await saved(owner)).toEqual(before);
  });

  it.each(["endpoint", "p256dh", "auth"] as const)(
    "does not delete a replacement when a stale 410 arrives after %s changes",
    async (field) => {
      const original = await device();
      const replacement = subscription();
      const change: Partial<Pick<typeof original, "endpoint" | "p256dh" | "auth">> = {
        [field]: field === "endpoint" ? replacement.endpoint : replacement.keys[field],
      };
      webPush.mockImplementationOnce(async ({ endpoint }) => {
        await db
          .update(pushSubscriptionsTable)
          .set(change)
          .where(eq(pushSubscriptionsTable.id, original.id));
        throw pushError(410, endpoint);
      });

      expect(await sendNotification(original.accountId, message)).toEqual({
        accepted: 0,
        expired: 1,
        failed: 0,
      });
      expect(webPush).toHaveBeenCalledTimes(1);
      expect(await saved(original.accountId)).toMatchObject([
        {
          id: original.id,
          accountId: original.accountId,
          sessionId: original.sessionId,
          endpoint: original.endpoint,
          p256dh: original.p256dh,
          auth: original.auth,
          ...change,
        },
      ]);
    },
  );
});

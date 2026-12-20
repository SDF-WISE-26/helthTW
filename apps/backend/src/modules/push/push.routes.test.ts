import "dotenv/config";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { generateVAPIDKeys } from "web-push";
import { accountsTable, pushSubscriptionsTable } from "../../db/schema";

// Only run database tests against an explicitly configured test database.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");
const { createSession, findSession } = await import("../accounts/accounts.service");
const { env } = await import("../../lib/env");

type Subscription = {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
};

const subscription = (): Subscription => {
  const key = createECDH("prime256v1");
  key.generateKeys();
  return {
    endpoint: `https://push.example.test/${randomUUID()}`,
    keys: {
      p256dh: key.getPublicKey().toString("base64url"),
      auth: randomBytes(16).toString("base64url"),
    },
  };
};

const put = (body: unknown, token?: string) =>
  app.request("/api/v1/push-subscriptions", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Cookie: `__Host-session=${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

const ownedAccounts: string[] = [];

const device = async (accountId?: string) => {
  if (!accountId) {
    const [account] = await db.insert(accountsTable).values({}).returning({ id: accountsTable.id });
    accountId = account!.id;
    ownedAccounts.push(accountId);
  }
  const token = await createSession(db, accountId);
  const session = await findSession(token);
  return { accountId, sessionId: session!.id, token };
};

const saved = (...accountIds: string[]) =>
  db
    .select()
    .from(pushSubscriptionsTable)
    .where(inArray(pushSubscriptionsTable.accountId, accountIds))
    .orderBy(pushSubscriptionsTable.id);

const expectSaved = async (response: Response) => {
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
};

afterAll(async () => {
  try {
    // Account deletion cascades to only the sessions and subscriptions owned by these tests.
    if (ownedAccounts.length) {
      await db.delete(accountsTable).where(inArray(accountsTable.id, ownedAccounts));
    }
  } finally {
    await db.$client.end();
  }
});

describe("push subscriptions", () => {
  it("rejects PUT without a session", async () => {
    const response = await put(subscription());
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("account_required");
  });
});

describe("push configuration", () => {
  const original = {
    VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
    VAPID_SUBJECT: env.VAPID_SUBJECT,
  };

  beforeEach(() => {
    const keys = generateVAPIDKeys();
    Object.assign(env, {
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      VAPID_SUBJECT: "mailto:push@example.test",
    });
  });

  afterEach(() => {
    Object.assign(env, original);
  });

  it("returns only the public key without requiring or creating a session", async () => {
    const response = await app.request("/api/v1/push-subscriptions/config");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ publicKey: env.VAPID_PUBLIC_KEY });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each(["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const)(
    "returns 503 when %s is missing",
    async (field) => {
      env[field] = undefined;

      const response = await app.request("/api/v1/push-subscriptions/config");

      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: { code: "push_unavailable", message: "Web Push is not configured" },
      });
    },
  );
});

describe.skipIf(!hasDb)("saving push subscriptions in the database", () => {
  it("stores the subscription for the authenticated account and session without echoing keys", async () => {
    const current = await device();
    const body = { ...subscription(), expirationTime: null };

    await expectSaved(await put(body, current.token));

    const rows = await saved(current.accountId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      accountId: current.accountId,
      sessionId: current.sessionId,
      endpoint: body.endpoint,
      ...body.keys,
    });
  });

  it("keeps one row and its identity when the same device saves again", async () => {
    const current = await device();
    const body = subscription();
    await expectSaved(await put(body, current.token));
    const [before] = await saved(current.accountId);

    await expectSaved(await put(body, current.token));

    const rows = await saved(current.accountId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: before!.id,
      createdAt: before!.createdAt,
      endpoint: body.endpoint,
      ...body.keys,
    });
  });

  it("replaces a device's endpoint and keys while retaining its row identity", async () => {
    const current = await device();
    await expectSaved(await put(subscription(), current.token));
    const [before] = await saved(current.accountId);
    const replacement = { ...subscription(), expirationTime: Date.now() + 60_000 };

    await expectSaved(await put(replacement, current.token));

    const rows = await saved(current.accountId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: before!.id,
      createdAt: before!.createdAt,
      accountId: current.accountId,
      sessionId: current.sessionId,
      endpoint: replacement.endpoint,
      ...replacement.keys,
    });
  });

  it("keeps subscriptions independent for two devices on the same account", async () => {
    const first = await device();
    const second = await device(first.accountId);
    const firstBody = subscription();
    const secondBody = subscription();
    await expectSaved(await put(firstBody, first.token));
    await expectSaved(await put(secondBody, second.token));
    const before = (await saved(first.accountId)).find((row) => row.sessionId === second.sessionId);
    const replacement = subscription();

    await expectSaved(await put(replacement, first.token));

    const rows = await saved(first.accountId);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.sessionId === first.sessionId)).toMatchObject({
      endpoint: replacement.endpoint,
      ...replacement.keys,
    });
    expect(rows.find((row) => row.sessionId === second.sessionId)).toEqual(before);
  });

  it.each([true, false])(
    "refuses to move another device's endpoint, same account: %s",
    async (sameAccount) => {
      const owner = await device();
      const claimant = await device(sameAccount ? owner.accountId : undefined);
      const original = subscription();
      await expectSaved(await put(original, owner.token));

      // Check both a first subscription and replacement of an existing subscription.
      for (const hasCurrent of [false, true]) {
        if (hasCurrent) await expectSaved(await put(subscription(), claimant.token));
        const before = await saved(owner.accountId, claimant.accountId);
        const response = await put(
          { ...subscription(), endpoint: original.endpoint },
          claimant.token,
        );

        expect(response.status).toBe(409);
        expect((await response.json()).error.code).toBe("push_subscription_conflict");
        expect(await saved(owner.accountId, claimant.accountId)).toEqual(before);
      }
    },
  );

  it.each([
    { name: "missing endpoint", body: (valid: Subscription) => ({ keys: valid.keys }) },
    {
      name: "HTTP endpoint",
      body: (valid: Subscription) => ({ ...valid, endpoint: "http://push.test/a" }),
    },
    { name: "invalid URL", body: (valid: Subscription) => ({ ...valid, endpoint: "not a URL" }) },
    { name: "missing keys", body: (valid: Subscription) => ({ endpoint: valid.endpoint }) },
    {
      name: "missing public key",
      body: (valid: Subscription) => ({ ...valid, keys: { auth: valid.keys.auth } }),
    },
    {
      name: "invalid public key encoding",
      body: (valid: Subscription) => ({
        ...valid,
        keys: { ...valid.keys, p256dh: "*".repeat(87) },
      }),
    },
    {
      name: "point outside P-256",
      body: (valid: Subscription) => ({
        ...valid,
        keys: {
          ...valid.keys,
          p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString("base64url"),
        },
      }),
    },
    {
      name: "missing auth key",
      body: (valid: Subscription) => ({ ...valid, keys: { p256dh: valid.keys.p256dh } }),
    },
    {
      name: "short auth key",
      body: (valid: Subscription) => ({
        ...valid,
        keys: { ...valid.keys, auth: randomBytes(15).toString("base64url") },
      }),
    },
    {
      name: "long auth key",
      body: (valid: Subscription) => ({
        ...valid,
        keys: { ...valid.keys, auth: randomBytes(17).toString("base64url") },
      }),
    },
    {
      name: "invalid auth encoding",
      body: (valid: Subscription) => ({
        ...valid,
        keys: { ...valid.keys, auth: `+${"A".repeat(21)}` },
      }),
    },
    {
      name: "invalid expiration time",
      body: (valid: Subscription) => ({ ...valid, expirationTime: "tomorrow" }),
    },
  ])("rejects $name without changing a subscription", async ({ body }) => {
    const current = await device();
    await expectSaved(await put(subscription(), current.token));
    const before = await saved(current.accountId);

    const response = await put(body(subscription()), current.token);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_request");
    expect(await saved(current.accountId)).toEqual(before);
  });

  it.each([
    ["body", "accountId"],
    ["body", "sessionId"],
    ["keys", "accountId"],
    ["keys", "sessionId"],
  ] as const)(
    "rejects caller identity in %s.%s without changing either account",
    async (location, field) => {
      const current = await device();
      const other = await device();
      await expectSaved(await put(subscription(), current.token));
      await expectSaved(await put(subscription(), other.token));
      const before = await saved(current.accountId, other.accountId);
      const valid = subscription();
      const body =
        location === "body"
          ? { ...valid, [field]: other[field] }
          : { ...valid, keys: { ...valid.keys, [field]: other[field] } };

      const response = await put(body, current.token);

      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
      expect(await saved(current.accountId, other.accountId)).toEqual(before);
    },
  );

  it("rejects a foreign token without creating or changing a subscription", async () => {
    const current = await device();
    await expectSaved(await put(subscription(), current.token));
    const before = await saved(current.accountId);

    const response = await put(subscription(), randomBytes(32).toString("base64url"));

    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("account_required");
    expect(await saved(current.accountId)).toEqual(before);
  });
});

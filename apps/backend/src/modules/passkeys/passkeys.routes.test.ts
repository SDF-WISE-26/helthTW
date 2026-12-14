import "dotenv/config";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { accountsTable, chatMessagesTable } from "../../db/schema";

// No authenticator in tests: the mock only checks the challenge, which it reads from
// clientDataJSON, so the one-time challenge logic still runs for real.
vi.mock("@simplewebauthn/server", async (importOriginal) => {
  const check = async (opts: {
    response: { id: string; response: { clientDataJSON: string } };
    expectedChallenge: (c: string) => Promise<boolean>;
  }) => {
    if (!(await opts.expectedChallenge(opts.response.response.clientDataJSON))) {
      throw new Error("Unexpected challenge");
    }
  };
  return {
    ...(await importOriginal<object>()),
    verifyRegistrationResponse: async (opts: Parameters<typeof check>[0]) => {
      await check(opts);
      const credential = { id: opts.response.id, publicKey: new Uint8Array([1]), counter: 0 };
      return { verified: true, registrationInfo: { credential } };
    },
    verifyAuthenticationResponse: async (opts: Parameters<typeof check>[0]) => {
      await check(opts);
      return { verified: true, authenticationInfo: { newCounter: 0 } };
    },
  };
});

const hasDb = !!process.env.DATABASE_URL;
process.env.DATABASE_URL ??= "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");

const cookieOf = (res: Response) => res.headers.get("set-cookie")?.split(/[=;]/)[1];
const post = (path: string, token?: string, body?: unknown) =>
  app.request(`/api/v1${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Cookie: `__Host-session=${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const accountId = async (token: string) =>
  (
    await (
      await app.request("/api/v1/accounts/me", { headers: { Cookie: `__Host-session=${token}` } })
    ).json()
  ).id as string;
const newAccount = async () => cookieOf(await post("/accounts"))!;
const credential = (id: string, challenge: string) => ({
  id,
  rawId: id,
  type: "public-key",
  response: { clientDataJSON: challenge },
});

async function addPasskey(token: string, id = crypto.randomUUID()) {
  const { challenge } = await (await post("/passkeys/registration/options", token)).json();
  const res = await post("/passkeys/registration", token, {
    response: credential(id, challenge),
  });
  expect(res.status).toBe(201);
  return id;
}

async function signIn(passkeyId: string, token?: string, confirmDeleteCurrent?: boolean) {
  const { challenge } = await (await post("/passkeys/authentication/options")).json();
  return post("/passkeys/authentication", token, {
    response: credential(passkeyId, challenge),
    confirmDeleteCurrent,
  });
}

describe("passkeys", () => {
  it("needs a session to register", async () => {
    expect((await post("/passkeys/registration/options")).status).toBe(401);
  });
});

describe.skipIf(!hasDb)("passkeys in the database", () => {
  afterAll(() => db.$client.end());

  it("signs a new device in to the same account", async () => {
    const phone = await newAccount();
    const passkey = await addPasskey(phone);

    const res = await signIn(passkey);
    expect(await res.json()).toEqual({ switched: true });
    const laptop = cookieOf(res)!;
    expect(laptop).toBeTruthy();
    expect(await accountId(laptop)).toBe(await accountId(phone));
  });

  it("accepts each challenge only once", async () => {
    const token = await newAccount();
    const { challenge } = await (await post("/passkeys/registration/options", token)).json();
    const response = credential(crypto.randomUUID(), challenge);
    expect((await post("/passkeys/registration", token, { response })).status).toBe(201);
    response.id = response.rawId = crypto.randomUUID();
    expect((await post("/passkeys/registration", token, { response })).status).toBe(400);
  });

  it("rejects an unknown passkey", async () => {
    expect((await signIn(crypto.randomUUID())).status).toBe(404);
  });

  it("keeps the session when the device already has that account", async () => {
    const token = await newAccount();
    const res = await signIn(await addPasskey(token), token);
    expect(await res.json()).toEqual({ switched: false });
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("replaces an empty account without asking", async () => {
    const passkey = await addPasskey(await newAccount());
    const device = await newAccount();
    const old = await accountId(device);

    expect((await signIn(passkey, device)).status).toBe(200);
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, old))).toHaveLength(0);
  });

  it("deletes an account with data only after confirmation", async () => {
    const passkey = await addPasskey(await newAccount());
    const device = await newAccount();
    const old = await accountId(device);
    await db
      .insert(chatMessagesTable)
      .values({ id: "m1", accountId: old, role: "user", parts: [] });

    const refused = await signIn(passkey, device);
    expect(refused.status).toBe(409);
    expect((await refused.json()).error.code).toBe("confirm_required");
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, old))).toHaveLength(1);

    expect((await signIn(passkey, device, true)).status).toBe(200);
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, old))).toHaveLength(0);
  });
});

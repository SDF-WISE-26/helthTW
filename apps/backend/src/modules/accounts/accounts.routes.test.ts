import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { accountsTable, chatMessagesTable, chatsTable, sessionsTable } from "../../db/schema";

// Only run database tests against an explicitly configured test database.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");
const { createSession } = await import("./accounts.service");

const me = (headers: Record<string, string> = {}, method = "GET") =>
  app.request("/api/v1/accounts/me", { method, headers });
const withToken = (token: string) => ({ Cookie: `__Host-session=${token}` });

const patch = (token: string, profile: unknown) =>
  app.request("/api/v1/accounts/me", {
    method: "PATCH",
    headers: { ...withToken(token), "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });

describe("requireAccount", () => {
  it.each(["GET", "PATCH", "DELETE"])("rejects %s without a session", async (method) => {
    const res = await me(undefined, method);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("account_required");
  });

  it.each(["GET", "PATCH", "DELETE"])(
    "ignores the old X-Account-Id header for %s",
    async (method) => {
      expect((await me({ "X-Account-Id": crypto.randomUUID() }, method)).status).toBe(401);
    },
  );

  it("answers unknown routes in the error format", async () => {
    const res = await app.request("/api/v1/nope");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("not_found");
  });
});

describe.skipIf(!hasDb)("account in the database", () => {
  let token = "";
  let id = "";

  afterAll(async () => {
    try {
      await db.delete(accountsTable).where(eq(accountsTable.id, id));
    } finally {
      await db.$client.end();
    }
  });

  it("creates an account and sets an httpOnly session cookie", async () => {
    const res = await app.request("/api/v1/accounts", { method: "POST" });
    expect(res.status).toBe(201);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^__Host-session=[\w-]{43};/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    token = cookie.split(/[=;]/)[1];
  });

  it("signs in with the cookie", async () => {
    const res = await me(withToken(token));
    expect(res.status).toBe(200);
    id = (await res.json()).id;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps the account when called again with a live session", async () => {
    const res = await app.request("/api/v1/accounts", {
      method: "POST",
      headers: withToken(token),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect((await (await me(withToken(token))).json()).id).toBe(id);
  });

  it.each(["fire_service", "police"] as const)(
    "persists the profession %s through PATCH /me",
    async (profession) => {
      const res = await patch(token, { profession });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ id, profession });
      expect(await (await me(withToken(token))).json()).toMatchObject({ id, profession });
      expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toMatchObject([
        { id, profession },
      ]);
    },
  );

  it("clears a saved profession through PATCH /me", async () => {
    expect((await patch(token, { profession: "fire_service" })).status).toBe(200);

    const res = await patch(token, { profession: null });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id, profession: null });
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toMatchObject([
      { id, profession: null },
    ]);
  });

  it.each([
    { name: "unknown profession", profile: { profession: "unknown" } },
    { name: "missing profession", profile: {} },
    { name: "extra account ID", profile: { profession: "police", accountId: crypto.randomUUID() } },
  ])("rejects PATCH /me with $name without changing the saved profession", async ({ profile }) => {
    expect((await patch(token, { profession: "fire_service" })).status).toBe(200);

    const res = await patch(token, profile);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toMatchObject([
      { id, profession: "fire_service" },
    ]);
  });

  it("stores only the hash of the token", async () => {
    const rows = await db.select().from(sessionsTable).where(eq(sessionsTable.accountId, id));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).not.toContain(token);
  });

  it.each(["GET", "PATCH", "DELETE"])(
    "rejects %s with a foreign token or the account ID used as token",
    async (method) => {
      expect((await me(withToken("x".repeat(43)), method)).status).toBe(401);
      expect((await me(withToken(id), method)).status).toBe(401);
    },
  );

  it("lists devices and removes another one, but not the current one", async () => {
    const other = await createSession(db, id, "Laptop");
    const devices = async () =>
      (
        await (
          await app.request("/api/v1/accounts/me/devices", { headers: withToken(token) })
        ).json()
      ).items;
    const list = await devices();
    expect(list).toHaveLength(2);
    const current = list.find((d: { current: boolean }) => d.current);
    const laptop = list.find((d: { userAgent: string }) => d.userAgent === "Laptop");

    const remove = (deviceId: string) =>
      app.request(`/api/v1/accounts/me/devices/${deviceId}`, {
        method: "DELETE",
        headers: withToken(token),
      });
    expect((await remove(current.id)).status).toBe(400);
    expect((await remove(crypto.randomUUID())).status).toBe(404);
    const stranger = (await app.request("/api/v1/accounts", { method: "POST" })).headers
      .get("set-cookie")!
      .split(/[=;]/)[1];
    const foreign = await app.request(`/api/v1/accounts/me/devices/${laptop.id}`, {
      method: "DELETE",
      headers: withToken(stranger),
    });
    expect(foreign.status).toBe(404);
    expect((await remove(laptop.id)).status).toBe(204);
    expect((await me(withToken(other))).status).toBe(401);
    expect(await devices()).toHaveLength(1);
  });

  it("deletes the account, clears the cookie and leaves no rows for its ID in any table", async () => {
    const chatId = crypto.randomUUID();
    await db.insert(chatsTable).values({ id: chatId, accountId: id, title: "Test" });
    await db.insert(chatMessagesTable).values({
      id: crypto.randomUUID(),
      chatId,
      role: "user",
      parts: [{ type: "text", text: "Account deletion test" }],
    });

    const res = await me(withToken(token), "DELETE");
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toMatch(/^__Host-session=;.*Max-Age=0/);
    expect((await me(withToken(token))).status).toBe(401);
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toHaveLength(0);

    // Also covers tables added later, as long as they name their column account_id.
    const { rows } = await db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.columns where table_schema = 'public' and column_name = 'account_id'`,
    );
    for (const { table_name } of rows) {
      const left = await db.execute(
        sql`select 1 from ${sql.identifier(table_name)} where account_id = ${id}`,
      );
      expect(left.rows, table_name).toHaveLength(0);
    }
    // Its messages name the chat, not the account.
    expect(
      await db.select().from(chatMessagesTable).where(eq(chatMessagesTable.chatId, chatId)),
    ).toHaveLength(0);
  });
});

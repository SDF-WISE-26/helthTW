import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vite-plus/test";
import { accountsTable, chatMessagesTable } from "../../db/schema";

// Only run database tests against an explicitly configured test database.
const hasDb = !!process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://unused@localhost/unused";
const { default: app } = await import("../../app");
const { db } = await import("../../db");

const me = (id?: string, method = "GET") =>
  app.request("/api/v1/accounts/me", { method, headers: id ? { "X-Account-Id": id } : {} });

const patch = (id: string, profile: unknown) =>
  app.request("/api/v1/accounts/me", {
    method: "PATCH",
    headers: { "X-Account-Id": id, "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });

describe("requireAccount", () => {
  it.each(["GET", "PATCH", "DELETE"])("rejects %s without an account ID", async (method) => {
    const res = await me(undefined, method);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("account_required");
  });

  it.each(["GET", "PATCH", "DELETE"])("rejects %s with an invalid account ID", async (method) => {
    expect((await me("1 or 1=1", method)).status).toBe(401);
  });

  it("answers unknown routes in the error format", async () => {
    const res = await app.request("/api/v1/nope");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("not_found");
  });
});

describe.skipIf(!hasDb)("account in the database", () => {
  const id = crypto.randomUUID();

  afterAll(async () => {
    try {
      await db.delete(accountsTable).where(eq(accountsTable.id, id));
    } finally {
      await db.$client.end();
    }
  });

  it("creates the account on the first request", async () => {
    const res = await me(id);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id });
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toHaveLength(1);
  });

  it("does not create a second account for the same ID", async () => {
    await me(id);
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toHaveLength(1);
  });

  it.each(["fire_service", "police"] as const)(
    "persists the profession %s through PATCH /me",
    async (profession) => {
      const res = await patch(id, { profession });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ id, profession });
      expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toMatchObject([
        { id, profession },
      ]);
    },
  );

  it("clears a saved profession through PATCH /me", async () => {
    expect((await patch(id, { profession: "fire_service" })).status).toBe(200);

    const res = await patch(id, { profession: null });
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
    expect((await patch(id, { profession: "fire_service" })).status).toBe(200);

    const res = await patch(id, profile);
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
    expect(await db.select().from(accountsTable).where(eq(accountsTable.id, id))).toMatchObject([
      { id, profession: "fire_service" },
    ]);
  });

  it("deletes the account and leaves no rows for its ID in any table", async () => {
    await db.insert(chatMessagesTable).values({
      id: crypto.randomUUID(),
      accountId: id,
      role: "user",
      parts: [{ type: "text", text: "Account deletion test" }],
    });

    expect((await me(id, "DELETE")).status).toBe(204);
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
  });
});

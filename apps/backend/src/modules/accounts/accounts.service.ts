import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { AccountProfile } from "@helthtw/shared/accounts";
import { db } from "../../db";
import { accountsTable, sessionsTable } from "../../db/schema";

const publicFields = {
  id: accountsTable.id,
  profession: accountsTable.profession,
  createdAt: accountsTable.createdAt,
};

// 256 random bits, so a plain hash is enough: no salt, no constant-time compare needed.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// The token leaves the server only here, in the session cookie.
export async function createAccount() {
  const token = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    const [{ id }] = await tx.insert(accountsTable).values({}).returning({ id: accountsTable.id });
    await tx.insert(sessionsTable).values({ tokenHash: hashToken(token), accountId: id });
  });
  return token;
}

export async function findAccountId(token: string) {
  const [session] = await db
    .select({ accountId: sessionsTable.accountId })
    .from(sessionsTable)
    .where(eq(sessionsTable.tokenHash, hashToken(token)));
  return session?.accountId;
}

// requireAccount has found the account, so it always exists here.
export const getAccount = async (id: string) => {
  const [account] = await db
    .select(publicFields)
    .from(accountsTable)
    .where(eq(accountsTable.id, id));
  return account;
};

export const updateAccount = async (id: string, profile: AccountProfile) => {
  const [account] = await db
    .update(accountsTable)
    .set({ profession: profile.profession })
    .where(eq(accountsTable.id, id))
    .returning(publicFields);
  return account;
};

// Sessions and account data in other tables go with it via onDelete: "cascade".
export const deleteAccount = (id: string) =>
  db.delete(accountsTable).where(eq(accountsTable.id, id));

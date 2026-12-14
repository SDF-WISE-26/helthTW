import { createHash, randomBytes } from "node:crypto";
import { and, eq, exists, or } from "drizzle-orm";
import type { AccountProfile } from "@helthtw/shared/accounts";
import { db } from "../../db";
import {
  accountsTable,
  chatMessagesTable,
  incidentsTable,
  questionnaireResponsesTable,
  sessionsTable,
} from "../../db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const publicFields = {
  id: accountsTable.id,
  profession: accountsTable.profession,
  createdAt: accountsTable.createdAt,
};

// 256 random bits, so a plain hash is enough: no salt, no constant-time compare needed.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

// The token leaves the server only here, in the session cookie.
export async function createSession(tx: Tx | typeof db, accountId: string, userAgent?: string) {
  const token = randomBytes(32).toString("base64url");
  await tx.insert(sessionsTable).values({
    tokenHash: hashToken(token),
    accountId,
    userAgent: userAgent?.slice(0, 300),
  });
  return token;
}

export const createAccount = (userAgent?: string) =>
  db.transaction(async (tx) => {
    const [{ id }] = await tx.insert(accountsTable).values({}).returning({ id: accountsTable.id });
    return createSession(tx, id, userAgent);
  });

export async function findSession(token: string) {
  const [session] = await db
    .select({
      id: sessionsTable.id,
      accountId: sessionsTable.accountId,
      lastUsedAt: sessionsTable.lastUsedAt,
    })
    .from(sessionsTable)
    .where(eq(sessionsTable.tokenHash, hashToken(token)));
  return session;
}

export const touchSession = (id: string) =>
  db.update(sessionsTable).set({ lastUsedAt: new Date() }).where(eq(sessionsTable.id, id));

// requireAccount has found the account, so it always exists here.
export const getAccount = async (id: string) => {
  const [account] = await db
    .select(publicFields)
    .from(accountsTable)
    .where(eq(accountsTable.id, id));
  return account;
};

// Only what the person entered. Questionnaires the system scheduled do not count.
export async function hasData(id: string) {
  const [row] = await db
    .select({ id: accountsTable.id })
    .from(accountsTable)
    .where(
      and(
        eq(accountsTable.id, id),
        or(
          ...[incidentsTable, questionnaireResponsesTable, chatMessagesTable].map((table) =>
            exists(db.select().from(table).where(eq(table.accountId, id))),
          ),
        ),
      ),
    );
  return !!row;
}

export const updateAccount = async (id: string, profile: AccountProfile) => {
  const [account] = await db
    .update(accountsTable)
    .set({ profession: profile.profession })
    .where(eq(accountsTable.id, id))
    .returning(publicFields);
  return account;
};

// Sessions and account data in other tables go with it via onDelete: "cascade".
export const deleteAccount = (id: string, tx: Tx | typeof db = db) =>
  tx.delete(accountsTable).where(eq(accountsTable.id, id));

export const listDevices = async (accountId: string, currentId: string) => {
  const rows = await db
    .select({
      id: sessionsTable.id,
      userAgent: sessionsTable.userAgent,
      createdAt: sessionsTable.createdAt,
      lastUsedAt: sessionsTable.lastUsedAt,
    })
    .from(sessionsTable)
    .where(eq(sessionsTable.accountId, accountId))
    .orderBy(sessionsTable.createdAt);
  return rows.map((row) => ({ ...row, current: row.id === currentId }));
};

// False if the session does not exist or belongs to another account.
export async function removeDevice(accountId: string, id: string) {
  const deleted = await db
    .delete(sessionsTable)
    .where(and(eq(sessionsTable.accountId, accountId), eq(sessionsTable.id, id)))
    .returning({ id: sessionsTable.id });
  return deleted.length > 0;
}

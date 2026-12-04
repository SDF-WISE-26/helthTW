import {
  type AuthenticationResponseJSON,
  generateAuthenticationOptions,
  generateRegistrationOptions,
  type RegistrationResponseJSON,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db } from "../../db";
import { passkeysTable, webauthnChallengesTable } from "../../db/schema";
import { env } from "../../lib/env";
import { ApiError } from "../../lib/errors";
import { createSession, deleteAccount, hasData } from "../accounts/accounts.service";

const origin = env.WEBAUTHN_ORIGIN;
const rpID = new URL(origin).hostname;
const CHALLENGE_TTL = 5 * 60 * 1000;

// shortcut: no rate limit, open endpoints can fill this table for 5 minutes at a time.
// Upgrade together with the rate limit for POST /accounts.
async function storeChallenge(challenge: string, accountId: string | null) {
  await db.delete(webauthnChallengesTable).where(lt(webauthnChallengesTable.expiresAt, new Date()));
  await db.insert(webauthnChallengesTable).values({
    challenge,
    accountId,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL),
  });
}

// Deleting the row is the check, so each challenge works once.
const consumeChallenge = (accountId: string | null) => async (challenge: string) => {
  const t = webauthnChallengesTable;
  const used = await db
    .delete(t)
    .where(
      and(
        eq(t.challenge, challenge),
        accountId ? eq(t.accountId, accountId) : isNull(t.accountId),
        gt(t.expiresAt, new Date()),
      ),
    )
    .returning({ challenge: t.challenge });
  return used.length > 0;
};

// The library throws on any malformed or mismatching response. Logged, because a failing
// challenge lookup in the database ends up here too.
async function verified<T extends { verified: boolean }>(verify: Promise<T>) {
  const result = await verify.catch((err: unknown) => {
    console.error("Passkey verification failed:", err);
    return undefined;
  });
  if (!result?.verified) throw new ApiError(400, "passkey_invalid", "Passkey not accepted");
  return result;
}

export async function registrationOptions(accountId: string) {
  const existing = await db
    .select({ id: passkeysTable.id, transports: passkeysTable.transports })
    .from(passkeysTable)
    .where(eq(passkeysTable.accountId, accountId));
  const options = await generateRegistrationOptions({
    rpName: "helthTW",
    rpID,
    userName: "helthTW",
    userID: new TextEncoder().encode(accountId),
    attestationType: "none",
    excludeCredentials: existing.map(({ id, transports }) => ({
      id,
      transports: transports ?? undefined,
    })),
    // Discoverable, so a new device signs in without a user name.
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  await storeChallenge(options.challenge, accountId);
  return options;
}

export async function register(accountId: string, response: RegistrationResponseJSON) {
  const { registrationInfo } = await verified(
    verifyRegistrationResponse({
      response,
      expectedChallenge: consumeChallenge(accountId),
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false,
    }),
  );
  const { credential } = registrationInfo!;
  await db.insert(passkeysTable).values({
    id: credential.id,
    accountId,
    publicKey: Buffer.from(credential.publicKey).toString("base64url"),
    counter: credential.counter,
    transports: credential.transports,
  });
}

export async function authenticationOptions() {
  const options = await generateAuthenticationOptions({ rpID, userVerification: "preferred" });
  await storeChallenge(options.challenge, null);
  return options;
}

// Signs the device in to the passkey's account and returns the new session token,
// or null if the device already belongs to that account. The device's previous account
// is deleted: with data only if the person confirmed it.
export async function authenticate(
  response: AuthenticationResponseJSON,
  current: { accountId: string } | undefined,
  confirmDeleteCurrent: boolean,
  userAgent?: string,
) {
  const [passkey] = await db.select().from(passkeysTable).where(eq(passkeysTable.id, response.id));
  if (!passkey) throw new ApiError(404, "passkey_unknown", "Passkey belongs to no account");

  const previous = current && current.accountId !== passkey.accountId ? current.accountId : null;
  // Checked before verifying, so the challenge stays valid for the confirmed retry.
  if (previous && !confirmDeleteCurrent && (await hasData(previous))) {
    throw new ApiError(409, "confirm_required", "Signing in deletes this device's data");
  }

  const { authenticationInfo } = await verified(
    verifyAuthenticationResponse({
      response,
      expectedChallenge: consumeChallenge(null),
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: false,
      credential: {
        id: passkey.id,
        publicKey: Buffer.from(passkey.publicKey, "base64url"),
        counter: passkey.counter,
        transports: passkey.transports ?? undefined,
      },
    }),
  );

  return db.transaction(async (tx) => {
    await tx
      .update(passkeysTable)
      .set({ counter: authenticationInfo.newCounter })
      .where(eq(passkeysTable.id, passkey.id));
    if (current && !previous) return null;
    if (previous) await deleteAccount(previous, tx);
    return createSession(tx, passkey.accountId, userAgent);
  });
}

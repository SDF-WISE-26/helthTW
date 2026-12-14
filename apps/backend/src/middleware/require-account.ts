import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { ApiError } from "../lib/errors";
import { findSession, touchSession } from "../modules/accounts/accounts.service";

// Sent as "__Host-session": httpOnly, so XSS cannot read it, and bound to this exact origin.
export const SESSION_COOKIE = "session";

// Strict: no other site can send requests with it, so there is no CSRF token.
// 400 days is the most browsers keep a cookie.
export const sessionCookie = {
  prefix: "host",
  path: "/",
  secure: true,
  httpOnly: true,
  sameSite: "Strict",
  maxAge: 400 * 24 * 60 * 60,
} as const;

const DAY = 24 * 60 * 60 * 1000;

export const requireAccount = createMiddleware<{
  Variables: { accountId: string; sessionId: string };
}>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE, "host");
  const session = token && (await findSession(token));
  if (!session) throw new ApiError(401, "account_required", "Account required");
  if (Date.now() - session.lastUsedAt.getTime() > DAY) await touchSession(session.id);
  c.set("accountId", session.accountId);
  c.set("sessionId", session.id);
  await next();
});

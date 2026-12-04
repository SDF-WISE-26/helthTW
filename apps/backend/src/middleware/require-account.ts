import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { ApiError } from "../lib/errors";
import { findAccountId } from "../modules/accounts/accounts.service";

// Sent as "__Host-session": httpOnly, so XSS cannot read it, and bound to this exact origin.
export const SESSION_COOKIE = "session";

export const requireAccount = createMiddleware<{ Variables: { accountId: string } }>(
  async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE, "host");
    const accountId = token && (await findAccountId(token));
    if (!accountId) throw new ApiError(401, "account_required", "Account required");
    c.set("accountId", accountId);
    await next();
  },
);

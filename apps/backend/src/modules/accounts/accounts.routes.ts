import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { requireAccount, SESSION_COOKIE } from "../../middleware/require-account";
import { createAccount, deleteAccount, getAccount } from "./accounts.service";

// Strict: no other site can send requests with it, so there is no CSRF token.
// 400 days is the most browsers keep a cookie.
const sessionCookie = {
  prefix: "host",
  path: "/",
  secure: true,
  httpOnly: true,
  sameSite: "Strict",
  maxAge: 400 * 24 * 60 * 60,
} as const;

export const accountsRoutes = new Hono()
  .post("/", async (c) => {
    setCookie(c, SESSION_COOKIE, await createAccount(), sessionCookie);
    return c.body(null, 201);
  })
  .get("/me", requireAccount, async (c) => c.json(await getAccount(c.get("accountId")), 200))
  .delete("/me", requireAccount, async (c) => {
    await deleteAccount(c.get("accountId"));
    deleteCookie(c, SESSION_COOKIE, sessionCookie);
    return c.body(null, 204);
  });

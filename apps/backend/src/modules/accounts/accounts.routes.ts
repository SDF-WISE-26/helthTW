import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { updateAccountSchema } from "./accounts.schemas";
import {
  createAccount,
  deleteAccount,
  findAccountId,
  getAccount,
  updateAccount,
} from "./accounts.service";
import { validate } from "../../lib/validate";
import { requireAccount, SESSION_COOKIE } from "../../middleware/require-account";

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
    // A second call must not swap a live session for a new, empty account.
    const token = getCookie(c, SESSION_COOKIE, "host");
    if (token && (await findAccountId(token))) return c.body(null, 200);
    setCookie(c, SESSION_COOKIE, await createAccount(), sessionCookie);
    return c.body(null, 201);
  })
  .get("/me", requireAccount, async (c) => c.json(await getAccount(c.get("accountId")), 200))
  .patch("/me", requireAccount, validate("json", updateAccountSchema), async (c) =>
    c.json(await updateAccount(c.get("accountId"), c.req.valid("json")), 200),
  )
  .delete("/me", requireAccount, async (c) => {
    await deleteAccount(c.get("accountId"));
    deleteCookie(c, SESSION_COOKIE, sessionCookie);
    return c.body(null, 204);
  });

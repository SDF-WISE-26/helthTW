import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { ApiError } from "../../lib/errors";
import { validate } from "../../lib/validate";
import { requireAccount, SESSION_COOKIE, sessionCookie } from "../../middleware/require-account";
import {
  createAccount,
  deleteAccount,
  getAccount,
  listDevices,
  removeDevice,
} from "./accounts.service";

export const accountsRoutes = new Hono()
  .post("/", async (c) => {
    setCookie(c, SESSION_COOKIE, await createAccount(c.req.header("user-agent")), sessionCookie);
    return c.body(null, 201);
  })
  .get("/me", requireAccount, async (c) => c.json(await getAccount(c.get("accountId")), 200))
  .delete("/me", requireAccount, async (c) => {
    await deleteAccount(c.get("accountId"));
    deleteCookie(c, SESSION_COOKIE, sessionCookie);
    return c.body(null, 204);
  })
  .get("/me/devices", requireAccount, async (c) =>
    c.json(await listDevices(c.get("accountId"), c.get("sessionId")), 200),
  )
  // The own device leaves via "Delete all data", not here.
  .delete(
    "/me/devices/:id",
    requireAccount,
    validate("param", z.object({ id: z.uuid() })),
    async (c) => {
      const { id } = c.req.valid("param");
      if (id === c.get("sessionId")) {
        throw new ApiError(400, "current_device", "Cannot remove the current device");
      }
      if (!(await removeDevice(c.get("accountId"), id))) {
        throw new ApiError(404, "not_found", "Device not found");
      }
      return c.body(null, 204);
    },
  );

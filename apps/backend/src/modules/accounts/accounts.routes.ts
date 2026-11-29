import { Hono } from "hono";
import { updateAccountSchema } from "./accounts.schemas";
import { deleteAccount, getAccount, updateAccount } from "./accounts.service";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";

export const accountsRoutes = new Hono()
  .get("/me", requireAccount, async (c) => c.json(await getAccount(c.get("accountId")), 200))
  .patch("/me", requireAccount, validate("json", updateAccountSchema), async (c) =>
    c.json(await updateAccount(c.get("accountId"), c.req.valid("json")), 200),
  )
  .delete("/me", requireAccount, async (c) => {
    await deleteAccount(c.get("accountId"));
    return c.body(null, 204);
  });

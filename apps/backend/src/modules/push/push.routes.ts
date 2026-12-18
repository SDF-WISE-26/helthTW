import { Hono } from "hono";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";
import { pushSubscriptionSchema } from "./push.schemas";
import { savePushSubscription } from "./push.service";

export const pushRoutes = new Hono().put(
  "/",
  requireAccount,
  validate("json", pushSubscriptionSchema),
  async (c) => {
    await savePushSubscription(c.get("accountId"), c.get("sessionId"), c.req.valid("json"));
    return c.body(null, 204);
  },
);

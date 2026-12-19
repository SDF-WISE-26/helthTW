import { Hono } from "hono";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";
import { pushSubscriptionSchema } from "./push.schemas";
import { getPushConfiguration, savePushSubscription, sendNotification } from "./push.service";

export const pushRoutes = new Hono()
  // The browser needs the public key before subscribing; private VAPID details stay server-side.
  .get("/config", (c) => c.json(getPushConfiguration()))
  // TODO: Remove with push-test-temporary.tsx after the Android/iOS push tests for #122.
  .post("/test", requireAccount, async (c) =>
    c.json(
      await sendNotification(
        c.get("accountId"),
        { title: "helthTW Push-Test", body: "Deine Push-Benachrichtigungen funktionieren." },
        { ttl: 60 },
      ),
    ),
  )
  .put("/", requireAccount, validate("json", pushSubscriptionSchema), async (c) => {
    await savePushSubscription(c.get("accountId"), c.get("sessionId"), c.req.valid("json"));
    return c.body(null, 204);
  });

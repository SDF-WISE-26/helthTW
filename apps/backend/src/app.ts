import { Hono } from "hono";
import { errorHandler, notFoundHandler } from "./lib/errors";
import { accountsRoutes } from "./modules/accounts/accounts.routes";
import { passkeysRoutes } from "./modules/passkeys/passkeys.routes";
import { chatRoutes } from "./modules/ai-chat/chat.routes";
import { incidentsRoutes } from "./modules/incidents/incidents.routes";
import { questionnairesRoutes } from "./modules/questionnaires/questionnaires.routes";
import { pushRoutes } from "./modules/push/push.routes";
import { voiceRoutes } from "./modules/voice/voice.routes";
import { wellbeingRoutes } from "./modules/wellbeing/wellbeing.routes";

// Routes must be chained so their types accumulate into AppType for the RPC client.
const app = new Hono()
  .basePath("/api")
  .get("/", (c) => c.text("Hello Hono!"))
  // Not /api/ping: HTW's network drops requests to exactly that path when they come through the VPN.
  .get("/alive_ping", (c) => c.json({ message: "pong" }, 200))
  .route("/v1/accounts", accountsRoutes)
  .route("/v1/passkeys", passkeysRoutes)
  .route("/v1/chat", chatRoutes)
  .route("/v1/questionnaires", questionnairesRoutes)
  .route("/v1/incidents", incidentsRoutes)
  .route("/v1/push-subscriptions", pushRoutes)
  .route("/v1/voice", voiceRoutes)
  .route("/v1/wellbeing", wellbeingRoutes);

app.onError(errorHandler);
app.notFound(notFoundHandler);

export default app;
export type AppType = typeof app;

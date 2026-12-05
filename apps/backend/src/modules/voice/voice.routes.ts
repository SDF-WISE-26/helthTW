import { Hono } from "hono";
import { requireAccount } from "../../middleware/require-account";
import { createVoiceSession } from "./voice.service";

export const voiceRoutes = new Hono().post("/sessions", requireAccount, async (c) => {
  const session = await createVoiceSession(c.get("accountId"));
  return c.json(session, 201);
});

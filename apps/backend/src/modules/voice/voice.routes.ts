import { Hono } from "hono";
import { z } from "zod";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";
import { requireOwnOrNewChat } from "../ai-chat/chat.service";
import { createVoiceSession } from "./voice.service";

// The chat the session continues. It may be new: then the person's first words create it.
const sessionSchema = z.object({ chatId: z.uuid() });

export const voiceRoutes = new Hono().post(
  "/sessions",
  requireAccount,
  validate("json", sessionSchema),
  async (c) => {
    const { chatId } = c.req.valid("json");
    await requireOwnOrNewChat(c.get("accountId"), chatId);
    return c.json(await createVoiceSession(c.get("accountId"), chatId), 201);
  },
);

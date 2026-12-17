import { Hono } from "hono";
import { createUIMessageStreamResponse } from "ai";
import { chatIdParam, chatRequestSchema } from "./chat.schemas";
import { deleteChat, getChatMessages, listChats, streamChatReply } from "./chat.service";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";

const DISPLAY_MESSAGES = 50;

export const chatRoutes = new Hono()
  .use(requireAccount)
  .get("/", async (c) => c.json({ items: await listChats(c.get("accountId")) }, 200))
  .get("/:id", validate("param", chatIdParam), async (c) => {
    const { id } = c.req.valid("param");
    return c.json(
      { messages: await getChatMessages(c.get("accountId"), id, DISPLAY_MESSAGES) },
      200,
    );
  })
  // The first message creates the chat under the ID the client picked.
  .post(
    "/:id/messages",
    validate("param", chatIdParam),
    validate("json", chatRequestSchema),
    async (c) => {
      const { message, catalog } = c.req.valid("json");
      const { id } = c.req.valid("param");
      const stream = await streamChatReply(c.get("accountId"), id, message, catalog);
      return createUIMessageStreamResponse({ stream });
    },
  )
  .delete("/:id", validate("param", chatIdParam), async (c) => {
    await deleteChat(c.get("accountId"), c.req.valid("param").id);
    return c.body(null, 204);
  });

import {
  streamText,
  convertToModelMessages,
  toUIMessageStream,
  type UIMessage,
  smoothStream,
  createIdGenerator,
} from "ai";
import { and, desc, eq, sql } from "drizzle-orm";
import type { ChatCatalog } from "@helthtw/shared/chat";
import { db } from "../../db";
import { chatMessagesTable, chatsTable } from "../../db/schema";
import { ApiError } from "../../lib/errors";
import { chatModel } from "../../lib/llm";
import { getAccount } from "../accounts/accounts.service";
import { buildSystemPrompt } from "./prompt/chat.prompt-utils";
import { createChatTools } from "./chat.tools";

export const CONTEXT_MESSAGES = 20;

const generateMessageId = createIdGenerator({ prefix: "msg" });

const notFound = () => new ApiError(404, "not_found", "Chat not found");

const ownChat = (accountId: string, chatId: string) =>
  and(eq(chatsTable.id, chatId), eq(chatsTable.accountId, accountId));

const titleLength = 100;
// The start of the first message, on one line.
const titleFrom = ({ parts }: UIMessage) => {
  const text = parts.map((p) => (p.type === "text" ? p.text : "")).join(" ");
  return Array.from(text.replace(/\s+/g, " ").trim()).slice(0, titleLength).join("");
};

export async function streamChatReply(
  accountId: string,
  chatId: string,
  message: UIMessage,
  catalog: ChatCatalog,
) {
  await openChat(accountId, chatId, message);
  // load history before saving the newest message, the filter covers retries
  const [loaded, account] = await Promise.all([
    loadMessages(accountId, chatId, CONTEXT_MESSAGES),
    getAccount(accountId),
  ]);
  const history = loaded.filter((m) => m.id !== message.id);
  await saveMessage(chatId, message);

  const messages = [...history, message];

  const result = streamText({
    model: chatModel,
    instructions: buildSystemPrompt(catalog, account.profession),
    messages: await convertToModelMessages(messages),
    tools: createChatTools(catalog, accountId),
    maxOutputTokens: 600,
    experimental_transform: smoothStream(),
  });

  return toUIMessageStream({
    stream: result.stream,
    originalMessages: messages,
    generateMessageId,
    onEnd: async ({ responseMessage, outcome }) => {
      if (outcome.status !== "completed") return;
      try {
        await saveMessage(chatId, responseMessage);
      } catch (error) {
        console.error("Saving the chat reply failed:", error);
      }
    },
  });
}

// The account's chats, the last used one first.
export async function listChats(accountId: string) {
  const rows = await db
    .select({ id: chatsTable.id, title: chatsTable.title, updatedAt: chatsTable.updatedAt })
    .from(chatsTable)
    .where(eq(chatsTable.accountId, accountId))
    .orderBy(desc(chatsTable.updatedAt));
  return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
}

// Call it before saving a message of the person: creates the chat with its first message, later
// only moves it to the top of the list. An ID that belongs to another account is a 404.
export async function openChat(accountId: string, chatId: string, message: UIMessage) {
  const opened = await db
    .insert(chatsTable)
    .values({ id: chatId, accountId, title: titleFrom(message) })
    .onConflictDoUpdate({
      target: chatsTable.id,
      set: { updatedAt: sql`now()` },
      setWhere: eq(chatsTable.accountId, accountId),
    })
    .returning({ id: chatsTable.id });
  if (opened.length === 0) throw notFound();
}

// For an ID that may be new: only one that belongs to another account is a 404.
export async function requireOwnOrNewChat(accountId: string, chatId: string) {
  const [chat] = await db
    .select({ accountId: chatsTable.accountId })
    .from(chatsTable)
    .where(eq(chatsTable.id, chatId));
  if (chat && chat.accountId !== accountId) throw notFound();
}

export async function getChatMessages(accountId: string, chatId: string, amount: number) {
  const [chat] = await db
    .select({ id: chatsTable.id })
    .from(chatsTable)
    .where(ownChat(accountId, chatId));
  if (!chat) throw notFound();
  return loadMessages(accountId, chatId, amount);
}

// The newest `amount` messages of a chat, oldest first. None if it does not exist (yet) or
// belongs to another account.
export async function loadMessages(
  accountId: string,
  chatId: string,
  amount: number,
): Promise<UIMessage[]> {
  const rows = await db
    .select({
      id: chatMessagesTable.id,
      role: chatMessagesTable.role,
      parts: chatMessagesTable.parts,
    })
    .from(chatMessagesTable)
    .innerJoin(chatsTable, eq(chatsTable.id, chatMessagesTable.chatId))
    .where(ownChat(accountId, chatId))
    .orderBy(desc(chatMessagesTable.createdAt))
    .limit(amount);
  return rows.reverse();
}

// Called twice per turn: for the user message when the request arrives, for the reply when it ends.
// Does not check the account: openChat must have run for this chat.
export async function saveMessage(chatId: string, message: UIMessage) {
  await db
    .insert(chatMessagesTable)
    .values({
      id: message.id,
      chatId,
      role: message.role as "user" | "assistant",
      parts: message.parts,
    })
    .onConflictDoNothing();
}

export async function deleteChat(accountId: string, chatId: string) {
  const deleted = await db
    .delete(chatsTable)
    .where(ownChat(accountId, chatId))
    .returning({ id: chatsTable.id });
  if (deleted.length === 0) throw notFound();
}

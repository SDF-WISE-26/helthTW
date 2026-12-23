import {
  createUIMessageStream,
  streamText,
  convertToModelMessages,
  toUIMessageStream,
  type UIMessage,
  type UIMessageStreamOnEndCallback,
  smoothStream,
  createIdGenerator,
} from "ai";
import { desc, eq } from "drizzle-orm";
import type { ChatCatalog } from "@helthtw/shared/chat";
import { db } from "../../db";
import { chatMessagesTable } from "../../db/schema";
import { chatModel } from "../../lib/llm";
import { getAccount } from "../accounts/accounts.service";
import { buildSystemPrompt } from "./prompt/chat.prompt-utils";
import { checkSafety, type SafetyHit } from "./chat.safety-check";
import { createChatTools, showBoundary, showCrisis } from "./chat.tools";

export const CONTEXT_MESSAGES = 20;

const generateMessageId = createIdGenerator({ prefix: "msg" });
const generateToolCallId = createIdGenerator({ prefix: "call" });

export async function streamChatReply(accountId: string, message: UIMessage, catalog: ChatCatalog) {
  // load history before saving the newest message, the filter covers retries
  const [loaded, account] = await Promise.all([
    loadMessages(accountId, CONTEXT_MESSAGES),
    getAccount(accountId),
  ]);
  const history = loaded.filter((m) => m.id !== message.id);
  await saveMessage(accountId, message);

  const messages = [...history, message];

  const hit = await checkSafety(messages);
  if (hit) return streamFixedResponse(accountId, messages, hit);

  const result = streamText({
    model: chatModel,
    instructions: buildSystemPrompt(catalog, account.profession),
    messages: await convertToModelMessages(messages),
    tools: createChatTools(catalog, accountId),
    maxOutputTokens: 600,
    experimental_transform: smoothStream(),
    onError: ({ error }) => {
      console.error("The chat reply failed:", error instanceof Error ? error.name : "unknown");
    },
  });

  return toUIMessageStream({
    stream: result.stream,
    originalMessages: messages,
    generateMessageId,
    onEnd: saveReply(accountId),
  });
}

// Answers that skip the LLM still need the same stream schema, so the chat shows and stores both alike.
function streamFixedResponse(accountId: string, messages: UIMessage[], hit: SafetyHit) {
  return createUIMessageStream({
    originalMessages: messages,
    generateId: generateMessageId,
    execute: async ({ writer }) => {
      const toolCallId = generateToolCallId();
      const output =
        hit.tool === "show_crisis"
          ? await showCrisis(accountId, hit.category, "decision_model")
          : await showBoundary(accountId, hit.category, "decision_model");
      writer.write({ type: "start" });
      writer.write({ type: "start-step" });
      writer.write({
        type: "tool-input-available",
        toolCallId,
        toolName: hit.tool,
        input: { category: hit.category },
      });
      writer.write({ type: "tool-output-available", toolCallId, output });
      writer.write({ type: "finish-step" });
      writer.write({ type: "finish" });
      writer.setOutcome({ status: "completed" }); // otherwise the reply is not saved
    },
    onEnd: saveReply(accountId),
  });
}

const saveReply =
  (accountId: string): UIMessageStreamOnEndCallback<UIMessage> =>
  async ({ responseMessage, outcome }) => {
    if (outcome.status !== "completed") return;
    try {
      await saveMessage(accountId, responseMessage);
    } catch (error) {
      console.error("Saving the chat reply failed:", error);
    }
  };

// The newest `amount` messages of the account's chat, oldest first.
export async function loadMessages(accountId: string, amount: number): Promise<UIMessage[]> {
  const rows = await db
    .select({
      id: chatMessagesTable.id,
      role: chatMessagesTable.role,
      parts: chatMessagesTable.parts,
    })
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.accountId, accountId))
    .orderBy(desc(chatMessagesTable.createdAt))
    .limit(amount);
  return rows.reverse();
}

// Called twice per turn: for the user message when the request arrives, for the reply when it ends.
export async function saveMessage(accountId: string, message: UIMessage) {
  await db
    .insert(chatMessagesTable)
    .values({
      id: message.id,
      accountId,
      role: message.role as "user" | "assistant",
      parts: message.parts,
    })
    .onConflictDoNothing();
}

// Removes the account's whole chat. The account itself stays.
export async function deleteMessages(accountId: string) {
  await db.delete(chatMessagesTable).where(eq(chatMessagesTable.accountId, accountId));
}

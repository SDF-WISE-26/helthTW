import { getJobContext, llm, voice, type JobContext } from "@livekit/agents";
import type { UIMessage } from "ai";
import {
  type ChatCatalog,
  chatCatalogSchema,
  showMaterialInputSchema,
  VOICE_CATALOG_RPC,
  VOICE_MATERIAL_TOPIC,
} from "@helthtw/shared/chat";
import { buildSystemPrompt, selectMaterial } from "../ai-chat/chat.service";
import { VOICE_INSTRUCTIONS } from "./voice.prompts";

export class HelthAgent extends voice.Agent {
  constructor(history: UIMessage[], catalog: ChatCatalog) {
    const chatCtx = llm.ChatContext.empty();
    for (const { role, parts } of history) {
      const text = parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join("")
        .trim();
      if (text) chatCtx.addMessage({ role, content: text });
      for (const p of parts) {
        if (p.type !== "tool-show_material" || p.state !== "output-available") continue;
        const call = { callId: p.toolCallId, name: "show_material" };
        chatCtx.items.push(
          llm.FunctionCall.create({ ...call, args: JSON.stringify(p.input) }),
          llm.FunctionCallOutput.create({
            ...call,
            output: JSON.stringify(p.output),
            isError: false,
          }),
        );
      }
    }
    super({
      instructions: buildSystemPrompt(catalog, VOICE_INSTRUCTIONS),
      chatCtx,
      tools: { show_material: showMaterialTool(catalog) },
    });
  }
}

const showMaterialTool = (catalog: ChatCatalog) =>
  llm.tool({
    description:
      "Zeigt der Person passendes Infomaterial und/oder Kontakte aus Abschnitt 7 im Chat an. Nur IDs aus Abschnitt 7 verwenden, insgesamt mindestens eine.",
    parameters: showMaterialInputSchema,
    execute: async (input, { ctx }) => {
      const output = selectMaterial(catalog, input);
      // The reply is already its own message, the chat would show it again with the material.
      input = { ...input, reply: "" };
      ctx.speechHandle.addDoneCallback(() => {
        getJobContext()
          .room.localParticipant?.sendText(JSON.stringify({ input, output }), {
            topic: VOICE_MATERIAL_TOPIC,
          })
          .catch((error) => console.error("Sending the material failed:", error));
      });
      return new llm.ToolResult(output, { replyRequired: false });
    },
  });

// One message per answer, material included, as text chat saves it.
export function answerMessage({ id, chatItems }: voice.SpeechHandle): UIMessage | undefined {
  const text = chatItems
    .map((item) => (item.type === "message" ? (item.textContent ?? "") : ""))
    .join("")
    .trim();
  const call = chatItems.find((item) => item.type === "function_call");
  const result = chatItems.find(
    (item) => item.type === "function_call_output" && item.callId === call?.callId,
  );
  // An error output (e.g. invalid arguments) is plain text, not JSON.
  if (
    call?.type === "function_call" &&
    result?.type === "function_call_output" &&
    !result.isError
  ) {
    const input = { ...JSON.parse(call.args), ...(text && { reply: text }) };
    const output = JSON.parse(result.output);
    const toolCallId = call.callId;
    return {
      id,
      role: "assistant",
      parts: [{ type: "tool-show_material", toolCallId, state: "output-available", input, output }],
    };
  }
  return text ? { id, role: "assistant", parts: [{ type: "text", text }] } : undefined;
}

// shortcut: an RPC answer is capped at 15 KiB (about 5 KiB with 25 entries), switch to a text stream when the content outgrows it.
export async function fetchCatalog(
  room: JobContext["room"],
  identity: string,
): Promise<ChatCatalog> {
  try {
    const payload = await room.localParticipant!.performRpc({
      destinationIdentity: identity,
      method: VOICE_CATALOG_RPC,
      payload: "",
    });
    return chatCatalogSchema.parse(JSON.parse(payload));
  } catch (error) {
    console.error("Loading the catalog failed:", error instanceof Error ? error.message : error);
    return { items: [], contacts: [] };
  }
}

import { DEFAULT_API_CONNECT_OPTIONS, llm, shortuuid } from "@livekit/agents";
import { streamText, tool, type ModelMessage, type ToolSet } from "ai";
import { chatModel } from "../../../lib/llm";

// Covers the whole reply. Gemini sometimes needs 7 s before the first word.
const VOICE_LLM_TIMEOUT_MS = 20_000;

type ModelInput = { instructions?: string; messages: ModelMessage[]; tools?: ToolSet };

export const createLlm = () => new VoiceLlm();

class VoiceLlm extends llm.LLM {
  label(): string {
    return "helthtw.VoiceLlm";
  }

  override get model(): string {
    return chatModel.modelId;
  }

  override get provider(): string {
    return "ai-sdk";
  }

  chat({
    chatCtx,
    toolCtx,
    connOptions = DEFAULT_API_CONNECT_OPTIONS,
  }: Parameters<llm.LLM["chat"]>[0]): llm.LLMStream {
    return new VoiceLlmStream(this, { chatCtx, toolCtx, connOptions });
  }
}

class VoiceLlmStream extends llm.LLMStream {
  protected async run(): Promise<void> {
    const id = shortuuid("voice_");
    const signal = this.abortController.signal;
    try {
      const input = { ...toModelInput(this.chatCtx), tools: toTools(this.toolCtx) };
      for await (const delta of streamReply(input, signal)) {
        if (signal.aborted) return;
        this.queue.put({ id, delta: { role: "assistant", ...delta } });
      }
    } catch (error) {
      // Interrupted by the user, not an error.
      if (signal.aborted) return;
      throw error;
    }
  }
}

async function* streamReply(input: ModelInput, abortSignal: AbortSignal) {
  // A hanging LLM would leave the caller in silence, the timeout makes it a logged error.
  const timeout = AbortSignal.timeout(VOICE_LLM_TIMEOUT_MS);
  const result = streamText({
    model: chatModel,
    ...input,
    maxOutputTokens: 300,
    abortSignal: AbortSignal.any([abortSignal, timeout]),
    // The default handler logs the request body, i.e. the conversation.
    onError: () => {},
  });
  let spoke = false;
  for await (const part of result.stream) {
    // Generic error only: LiveKit logs it, and the original contains the conversation.
    if (part.type === "error") throw new Error("LLM call failed");
    if (part.type === "text-delta") {
      spoke ||= part.text.trim() !== "";
      yield { content: part.text };
    }
    if (part.type === "tool-call") {
      // The reply of show_material is spoken as this turn's text, unless the model already spoke.
      const { reply } = part.input as { reply?: unknown };
      if (typeof reply === "string" && !spoke) yield { content: reply };
      const args = JSON.stringify(part.input);
      yield {
        toolCalls: [
          llm.FunctionCall.create({ callId: part.toolCallId, name: part.toolName, args }),
        ],
      };
    }
  }
  if (timeout.aborted) throw new Error("LLM call timed out");
}

// shortcut: assumes the agent's tools use Zod schemas (AI SDK takes those as-is), wrap raw JSON Schema with jsonSchema() if one doesn't.
function toTools(toolCtx: llm.ToolContext | undefined): ToolSet {
  return Object.fromEntries(
    Object.entries(toolCtx?.functionTools ?? {}).map(([name, t]) => [
      name,
      tool({ description: t.description, inputSchema: t.parameters as never }),
    ]),
  );
}

function toModelInput(chatCtx: llm.ChatContext): ModelInput {
  const instructions: string[] = [];
  const messages: ModelMessage[] = [];
  for (const item of chatCtx.items) {
    // Call and result together: OpenAI-style APIs reject a call without its result right after it.
    if (item.type === "function_call") {
      const result = chatCtx.items.find(
        (i) => i.type === "function_call_output" && i.callId === item.callId,
      );
      if (result?.type !== "function_call_output") continue;
      const { callId: toolCallId, name: toolName } = item;
      messages.push(
        {
          role: "assistant",
          content: [{ type: "tool-call", toolCallId, toolName, input: JSON.parse(item.args) }],
        },
        {
          role: "tool",
          content: [
            {
              type: "tool-result",
              toolCallId,
              toolName,
              output: { type: "text", value: result.output },
            },
          ],
        },
      );
    }
    if (item.type !== "message") continue;
    const text = item.textContent;
    if (!text) continue;
    if (item.role === "system" || item.role === "developer") instructions.push(text);
    else messages.push({ role: item.role, content: text });
  }
  return { instructions: instructions.join("\n\n") || undefined, messages };
}

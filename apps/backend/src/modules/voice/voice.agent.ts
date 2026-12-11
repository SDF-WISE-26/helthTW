import { llm, voice } from "@livekit/agents";
import type { UIMessage } from "ai";
import { VOICE_INSTRUCTIONS } from "./voice.prompts";

export class HelthAgent extends voice.Agent {
  constructor(history: UIMessage[]) {
    const chatCtx = llm.ChatContext.empty();
    for (const { role, parts } of history) {
      const text = parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join("")
        .trim();
      if (text) chatCtx.addMessage({ role, content: text });
    }
    super({ instructions: VOICE_INSTRUCTIONS, chatCtx });
  }
}

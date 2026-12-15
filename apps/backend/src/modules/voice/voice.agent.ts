import { llm, voice } from "@livekit/agents";
import type { Profession } from "@helthtw/shared/accounts";
import type { UIMessage } from "ai";
import { renderProfession } from "../ai-chat/prompt/chat.prompt-utils";
import { VOICE_INSTRUCTIONS } from "./voice.prompts";

export class HelthAgent extends voice.Agent {
  constructor(history: UIMessage[], profession: Profession | null) {
    const chatCtx = llm.ChatContext.empty();
    for (const { role, parts } of history) {
      const text = parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join("")
        .trim();
      if (text) chatCtx.addMessage({ role, content: text });
    }
    const instructions = VOICE_INSTRUCTIONS.replace("{{PROFESSION}}", () =>
      renderProfession(profession),
    );
    super({ instructions, chatCtx });
  }
}

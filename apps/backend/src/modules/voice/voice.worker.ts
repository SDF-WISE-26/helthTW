import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  cli,
  defineAgent,
  inference,
  metrics,
  ServerOptions,
  voice,
  type JobContext,
  type JobProcess,
  type VAD,
} from "@livekit/agents";
import type { UIMessage } from "ai";
import { getAccount } from "../accounts/accounts.service";
import { CONTEXT_MESSAGES, loadMessages, openChat, saveMessage } from "../ai-chat/chat.service";
import { createLlm } from "./providers/llm";
import { createStt } from "./providers/stt";
import { createTts } from "./providers/tts";
import { loadVad } from "./providers/vad";
import { HelthAgent } from "./voice.agent";
import { VOICE_AGENT_NAME } from "./voice.constants";
import { requireVoiceEnv } from "./voice.env";
import { GREETING } from "./voice.prompts";

const env = requireVoiceEnv();

export default defineAgent({
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await loadVad();
  },

  entry: async (ctx: JobContext) => {
    const { accountId, chatId } = z
      .object({ accountId: z.uuid(), chatId: z.uuid() })
      .parse(JSON.parse(ctx.job.metadata));
    const [history, account] = await Promise.all([
      loadMessages(accountId, chatId, CONTEXT_MESSAGES),
      getAccount(accountId),
    ]);

    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad as VAD,
      stt: createStt(env),
      llm: createLlm(),
      tts: createTts(env),
      // Local, LiveKit's defaults send audio to LiveKit Inference.
      turnHandling: {
        turnDetection: new inference.TurnDetector({ version: "v1-mini" }),
        interruption: { mode: "vad" },
      },
    });

    // Timings and token counts only, no transcripts.
    session.on(voice.AgentSessionEventTypes.MetricsCollected, (ev) =>
      metrics.logMetrics(ev.metrics),
    );

    // The person's first words create the chat, so a greeting waits for them. One save after the
    // other: `created_at` is the order of the messages.
    const unsaved: UIMessage[] = [];
    let chatOpen = history.length > 0;
    let saving = Promise.resolve();
    const save = (message: UIMessage) => {
      unsaved.push(message);
      if (message.role === "user") chatOpen = true;
      if (!chatOpen) return;
      const batch = unsaved.splice(0);
      saving = saving
        .then(async () => {
          if (message.role === "user") await openChat(accountId, chatId, message);
          for (const m of batch) await saveMessage(chatId, m);
        })
        .catch(() => console.error("Saving a voice message failed.")); // the error holds the text
    };

    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, ({ item }) => {
      if (item.type !== "message" || (item.role !== "user" && item.role !== "assistant")) return;
      const text = item.textContent?.trim();
      if (!text) return;
      save({ id: item.id, role: item.role, parts: [{ type: "text", text }] });
    });

    // Otherwise the LiveKit Cloud project setting decides, and it uploads audio and transcripts.
    await session.start({
      agent: new HelthAgent(history, account.profession),
      room: ctx.room,
      record: false,
    });
    await ctx.connect();

    if (history.length === 0) session.say(GREETING);
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    agentName: VOICE_AGENT_NAME,
    wsURL: env.LIVEKIT_URL,
    apiKey: env.LIVEKIT_API_KEY,
    apiSecret: env.LIVEKIT_API_SECRET,
  }),
);

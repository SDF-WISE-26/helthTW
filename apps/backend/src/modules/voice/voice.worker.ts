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
import { CONTEXT_MESSAGES, loadMessages, saveMessage } from "../ai-chat/chat.service";
import { createLlm } from "./providers/llm";
import { createStt } from "./providers/stt";
import { createTts } from "./providers/tts";
import { loadVad } from "./providers/vad";
import { answerMessage, fetchCatalog, HelthAgent } from "./voice.agent";
import { VOICE_AGENT_NAME } from "./voice.constants";
import { requireVoiceEnv } from "./voice.env";
import { GREETING } from "./voice.prompts";

const env = requireVoiceEnv();

export default defineAgent({
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await loadVad();
  },

  entry: async (ctx: JobContext) => {
    const { accountId } = z.object({ accountId: z.uuid() }).parse(JSON.parse(ctx.job.metadata));
    const history = await loadMessages(accountId, CONTEXT_MESSAGES);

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

    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, ({ item }) => {
      if (item.type !== "message" || item.role !== "user") return;
      const text = item.textContent?.trim();
      if (!text) return;
      saveMessage(accountId, {
        id: item.id,
        role: item.role,
        parts: [{ type: "text", text }],
      }).catch(
        () => console.error("Saving a voice message failed."), // the error holds the text
      );
    });

    session.on(voice.AgentSessionEventTypes.SpeechCreated, ({ speechHandle }) =>
      speechHandle.addDoneCallback(() => {
        const message = answerMessage(speechHandle);
        if (!message) return;
        saveMessage(accountId, message).catch(() =>
          console.error("Saving a voice message failed."),
        );
      }),
    );

    await ctx.connect();
    const catalog = await fetchCatalog(ctx.room, (await ctx.waitForParticipant()).identity);

    // Otherwise the LiveKit Cloud project setting decides, and it uploads audio and transcripts.
    await session.start({
      agent: new HelthAgent(history, catalog),
      room: ctx.room,
      record: false,
    });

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

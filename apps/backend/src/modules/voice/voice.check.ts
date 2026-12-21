import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { Room } from "@livekit/rtc-node";
import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { db } from "../../db";
import { VOICE_STT_MODEL } from "./voice.constants";
import { requireVoiceEnv } from "./voice.env";

// Tests each service the voice worker needs, prints one line and exits with 1 if one fails.
// Sends no speech and no prompt, so it uses no LLM tokens or ElevenLabs credits.
const env = requireVoiceEnv();
const TIMEOUT_MS = 20_000;

const checks: Record<string, () => Promise<unknown>> = {
  db: () => db.$client.query("select 1"),
  llm: checkLlm,
  stt: () => checkElevenLabs(`speech-to-text/realtime?model_id=${VOICE_STT_MODEL}`),
  tts: () =>
    checkElevenLabs(
      `text-to-speech/${env.VOICE_TTS_VOICE_ID}/stream-input?model_id=${env.VOICE_TTS_MODEL}`,
      [{ text: " " }, { text: "" }],
    ),
  livekit: () =>
    new RoomServiceClient(
      env.LIVEKIT_URL.replace(/^ws/, "http"),
      env.LIVEKIT_API_KEY,
      env.LIVEKIT_API_SECRET,
    ).listRooms(),
  // Signaling works through the proxy, so if only this one fails, the audio's way through voice-tunnel is broken.
  audio: checkAudio,
};

async function checkLlm() {
  const res = await fetch(`${env.LLM_BASE_URL.replace(/\/$/, "")}/models/${env.LLM_MODEL}`, {
    headers: { Authorization: `Bearer ${env.LLM_API_KEY}` },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

// Over the WebSockets the worker uses: its key may lack the rights for ElevenLabs' other endpoints.
function checkElevenLabs(path: string, messages: object[] = []) {
  return new Promise<void>((resolve, reject) => {
    const options = { headers: { "xi-api-key": env.ELEVENLABS_API_KEY } } as unknown as string[];
    const ws = new WebSocket(`wss://api.elevenlabs.io/v1/${path}`, options);
    ws.onopen = () => messages.forEach((message) => ws.send(JSON.stringify(message)));
    ws.onmessage = ({ data }) => {
      const { error } = JSON.parse(String(data)) as { error?: string };
      if (error) reject(new Error(error));
      else resolve();
      ws.close();
    };
    ws.onerror = () => reject(new Error("connection failed"));
    ws.onclose = ({ code }) => reject(new Error(`closed with ${code}`));
  });
}

// Only resolves once the WebRTC connection is up. The worker joins by dispatch only, so it stays out of this room.
async function checkAudio() {
  const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
    identity: "voice-check",
    ttl: "1m",
  });
  token.addGrant({ room: `voice-check-${randomUUID()}`, roomJoin: true });
  const room = new Room();
  await room.connect(env.LIVEKIT_URL, await token.toJwt(), {
    autoSubscribe: false,
    dynacast: false,
  });
  await room.disconnect();
}

let ok = true;
const results = await Promise.all(
  Object.entries(checks).map(async ([name, check]) => {
    const timeout = sleep(TIMEOUT_MS).then(() => Promise.reject(new Error("timeout")));
    try {
      await Promise.race([check(), timeout]);
      return `${name} ok`;
    } catch (error) {
      ok = false;
      return `${name} FAILED (${error instanceof Error ? error.message : String(error)})`;
    }
  }),
);

console.log(`voice check ${ok ? "ok" : "FAILED"}: ${results.join(", ")}`);
process.exit(ok ? 0 : 1);

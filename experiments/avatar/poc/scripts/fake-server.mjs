// Starts the PoC page on 127.0.0.1:5280 with a fake LLM and fake speech, so the page can be checked
// without Azure keys. The audio is a macOS `say` WAV made once in the OS temp dir.
// FAIL_TTS=1 makes the speech step fail.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app-server.mjs";

const REPLY = "Das klingt anstrengend. Ich bin da und höre dir zu.";
const wav = join(tmpdir(), "avatar-poc-fake.wav");
if (!existsSync(wav)) {
  execFileSync("say", [
    "-v",
    "Anna",
    "--file-format=WAVE",
    "--data-format=LEI16@24000",
    "-o",
    wav,
    REPLY,
  ]);
}
const audio = readFileSync(wav);
// 24 kHz, 16 bit, mono: 48000 bytes per second after the 44-byte header.
const durationMs = Math.round(((audio.length - 44) / 48000) * 1000);

// Hand-written visemes spread over the duration: [Azure ID, share of the duration].
const PATTERN = [0, 12, 4, 6, 3, 7, 21, 5, 0, 2, 12, 3, 1, 10, 7, 0, 4, 18, 14, 2, 10, 5, 0];
const visemes = PATTERN.map((id, i) => ({
  id,
  ms: Math.round((i / PATTERN.length) * durationMs),
}));

// Words spread evenly over the duration, like the Azure word boundaries.
const wordTexts = REPLY.split(/\s+/).map((w) => w.replace(/[.,]/g, ""));
const words = wordTexts.map((text, i) => ({
  text,
  ms: Math.round((i / wordTexts.length) * durationMs),
  endMs: Math.round(((i + 1) / wordTexts.length) * durationMs),
}));

const app = createApp({
  ask: async () => {
    await new Promise((r) => setTimeout(r, 700));
    return { reply: REPLY, mood: "concerned" };
  },
  speak: async () => {
    await new Promise((r) => setTimeout(r, 400));
    if (process.env.FAIL_TTS === "1") throw new Error("fake tts failure");
    return { audio, visemes, words, durationMs };
  },
  root: fileURLToPath(new URL("..", import.meta.url)),
});
app.listen(5280, "127.0.0.1", () => console.log("fake server on http://127.0.0.1:5280"));

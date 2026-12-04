// Calls Azure speech once per test sentence and prints the viseme IDs with their ms and the audio length.
// Reads AZURE_SPEECH_KEY and AZURE_SPEECH_REGION from experiments/avatar/poc/.env. No audio is played or saved.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { VOICES, synthesize } from "../src/tts.mjs";

const envFile = new URL("../.env", import.meta.url);
if (!existsSync(envFile)) {
  console.error("Missing experiments/avatar/poc/.env");
  process.exit(1);
}
const env = parseEnv(readFileSync(envFile, "utf8"));
for (const name of ["AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION"]) {
  if (!env[name]) {
    console.error(`Missing ${name} in experiments/avatar/poc/.env`);
    process.exit(1);
  }
}

const sentences = [
  "Schön, dass du da bist.",
  "Über München fliegen Möwen.",
  "Pfeif auf die Pflicht.",
  "Ich höre dir zu.",
];

for (const text of sentences) {
  try {
    const { audio, visemes, durationMs } = await synthesize({
      text,
      voice: VOICES[0],
      key: env.AZURE_SPEECH_KEY,
      region: env.AZURE_SPEECH_REGION,
      sdk,
    });
    console.log(`\n${text}`);
    console.log(`  audio ${audio.length} bytes, ${durationMs} ms, ${visemes.length} visemes`);
    console.log(`  ${visemes.map((v) => `${v.id}@${v.ms}`).join(" ")}`);
  } catch (error) {
    console.log(`\nFehler: ${error.message}`);
  }
}

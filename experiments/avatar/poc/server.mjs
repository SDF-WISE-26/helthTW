// Starts the avatar PoC on http://127.0.0.1:5280 with the real LLM and Azure speech.
// Reads poc/.env and apps/backend/.env. A missing variable is reported by name only; the page still loads,
// and the affected step then fails with an error the page can show.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { createApp } from "./src/app-server.mjs";
import { askLlm } from "./src/llm.mjs";
import * as sdk from "microsoft-cognitiveservices-speech-sdk";
import { synthesize } from "./src/tts.mjs";

const files = {
  poc: { url: new URL("./.env", import.meta.url), label: "poc/.env" },
  backend: {
    url: new URL("../../../apps/backend/.env", import.meta.url),
    label: "apps/backend/.env",
  },
};

function load({ url }) {
  try {
    return parseEnv(readFileSync(url, "utf8"));
  } catch {
    return {};
  }
}

function check(file, env, names) {
  let ok = true;
  for (const name of names) {
    if (!env[name]) {
      console.error(`Missing ${name} in ${file.label}`);
      ok = false;
    }
  }
  return ok;
}

const pocEnv = load(files.poc);
const backendEnv = load(files.backend);
const llmOk = check(files.backend, backendEnv, ["LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL"]);
const ttsOk = check(files.poc, pocEnv, ["AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION"]);

const ask = async ({ history, text }) => {
  if (!llmOk) throw new Error("llm config");
  return askLlm({ history, text, env: backendEnv });
};
const speak = async ({ text, voice }) => {
  if (!ttsOk) throw new Error("tts config");
  return synthesize({
    text,
    voice,
    key: pocEnv.AZURE_SPEECH_KEY,
    region: pocEnv.AZURE_SPEECH_REGION,
    sdk,
  });
};

const root = fileURLToPath(new URL(".", import.meta.url));
createApp({ ask, speak, root }).listen(5280, "127.0.0.1", () => {
  console.log("Avatar PoC: http://127.0.0.1:5280");
});

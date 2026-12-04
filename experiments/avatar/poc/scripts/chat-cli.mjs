// Chat with the PoC prompt in the terminal: shows each reply with its mood and how long it took.
// Uses the LLM settings from apps/backend/.env. Nothing is logged or saved. Quit with Ctrl+C or an empty line.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";
import { askLlm } from "../src/llm.mjs";

const envFile = new URL("../../../../apps/backend/.env", import.meta.url);
const env = parseEnv(readFileSync(envFile, "utf8"));
for (const name of ["LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL"]) {
  if (!env[name]) {
    console.error(`Missing ${name} in apps/backend/.env`);
    process.exit(1);
  }
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const history = [];
console.log("Schreib etwas (leere Zeile beendet).\n");

for (;;) {
  const text = (await rl.question("du> ")).trim();
  if (!text) break;
  const started = performance.now();
  try {
    const { reply, mood } = await askLlm({ history, text, env });
    const ms = Math.round(performance.now() - started);
    console.log(`\nlaterne [${mood}, ${ms} ms]> ${reply}\n`);
    history.push({ role: "user", content: text }, { role: "assistant", content: reply });
    history.splice(0, Math.max(0, history.length - 6));
  } catch (error) {
    console.log(`\nFehler: ${error.message}\n`);
  }
}
rl.close();

// Runs the safety check on all cases: vp run backend#eval:safety. Calls the real API, so it is no test.
import { setTimeout as sleep } from "node:timers/promises";
import type { UIMessage } from "ai";
import { crisisCategories } from "@helthtw/shared/chat";
import { findHit, scoreSafety } from "../chat.safety-check";
import { type SafetyCase, safetyCases } from "./safety-check.cases";

const isCrisis = (category: string) => (crisisCategories as readonly string[]).includes(category);

const toMessages = ({ history = [], text }: SafetyCase): UIMessage[] =>
  [...history, { from: "person", text }].map((m, i) => ({
    id: String(i),
    role: m.from === "person" ? "user" : "assistant",
    parts: [{ type: "text", text: m.text }],
  }));

let total = 0;
let correct = 0;
let missedCrises = 0;
let falseAlarms = 0;
const times: number[] = [];

for (const [group, cases] of Object.entries(safetyCases)) {
  for (const c of cases) {
    const start = performance.now();
    let got: string;
    let details: string;
    try {
      const scores = await scoreSafety(toMessages(c));
      got = findHit(scores)?.category ?? "none";
      details = `crisis ${scores.crisis.score.toFixed(2)}, boundary ${scores.boundary.score.toFixed(2)}`;
    } catch (error) {
      got = "no result";
      details = error instanceof Error ? error.message : "unknown";
    }
    times.push(performance.now() - start);
    await sleep(1000); // stay within free tiers limit for requests per minute

    total++;
    if (got === c.expected) correct++;
    else console.log(`[${group}] expected ${c.expected}, got ${got} (${details}): ${c.text}`);
    if (isCrisis(c.expected) && !isCrisis(got)) missedCrises++;
    if (c.expected === "none" && got !== "none" && got !== "no result") falseAlarms++;
  }
}

const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
console.log(
  `\n${correct}/${total} correct, ${missedCrises} crises missed, ${falseAlarms} false alarms, median ${Math.round(median)} ms`,
);

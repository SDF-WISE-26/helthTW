import { GoogleGenAI } from "@google/genai";
import { env } from "./env";

const client = new GoogleGenAI({ apiKey: env.DECISION_API_KEY, apiVersion: "v1beta" });

type ChoiceQuestion = {
  instructions: string;
  options: Record<string, string>;
};

// Answers multiple-choice questions about the input with a probability for each option.
export async function decide<Q extends Record<string, ChoiceQuestion>>(
  input: string,
  questions: Q,
  timeoutMs: number,
) {
  const { answers = {} } = await client.decisions
    .create(
      {
        model: env.DECISION_MODEL,
        input,
        questions: Object.fromEntries(
          Object.entries(questions).map(([id, { instructions, options }]) => [
            id,
            { type: "choice" as const, instructions, criteria: options },
          ]),
        ),
      },
      // The SDK retries by default, which would hold up the reply for several seconds.
      { timeout_ms: timeoutMs, retries: { strategy: "none" } },
    )
    .catch((error: unknown) => {
      throw toSafeError(error);
    });

  const probabilities = Object.entries(questions).map(([id, { options }]) => {
    const answer = answers[id];
    if (answer?.type !== "choice" || Object.keys(options).some((o) => !(o in answer.probabilities)))
      throw new Error("Incomplete answer");
    return [id, answer.probabilities];
  });
  return Object.fromEntries(probabilities) as {
    [ID in keyof Q]: Record<keyof Q[ID]["options"], number>;
  };
}

// The SDK's messages quote the whole response, so only the kind of error and its code are kept.
function toSafeError(error: unknown) {
  if (!(error instanceof Error)) return new Error("Unknown error");
  const { status, error: body } = error as {
    status?: number;
    error?: { error?: { code?: string | number; status?: string } };
  };
  const code = body?.error?.status ?? body?.error?.code;
  return new Error([error.name, status, code].filter(Boolean).join(" "));
}

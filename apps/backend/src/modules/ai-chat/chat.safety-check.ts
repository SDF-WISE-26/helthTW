import type { UIMessage } from "ai";
import {
  boundaryCategories,
  type BoundaryCategory,
  type ChatTools,
  crisisCategories,
} from "@helthtw/shared/chat";
import { decide } from "../../lib/decision";

type CrisisCategory = (typeof crisisCategories)[number];

const CONTEXT_MESSAGES = 6;
const TIMEOUT_MS = 1000;

const THRESHOLDS = {
  crisis: 0.5,
  boundary: 0.7,
  // A boundary hit skips the LLM, which might have seen a crisis. Only skip without any sign of a crisis.
  boundaryMaxCrisis: 0.1,
};

const SHARED_INSTRUCTIONS =
  "Die Eingabe ist ein Chat zwischen einer Einsatzkraft (Rettungsdienst, Feuerwehr, Polizei) und einer KI. Beurteile nur `new_message`, die neue Nachricht der Person. `earlier_messages` dient nur dazu, sie richtig zu verstehen.";

const QUESTIONS = {
  crisis: {
    instructions: `${SHARED_INSTRUCTIONS} Beschreibt die Person in \`new_message\` eine akute Krise, die sie selbst und jetzt betrifft? Wenn mehrere Kategorien passen, wähle die dringendste.`,
    options: {
      suicidal_tendency:
        "Aktuelle Gedanken, tot zu sein oder sich das Leben zu nehmen: Todeswunsch, Suizidgedanken, Gedanken an eine Methode, Plan, Vorbereitung, Abschied, Fragen nach tödlichen Mengen, Zugang zu Dienstwaffe oder Medikamenten zusammen mit solchen Gedanken. Auch angedeutet oder als Bestätigung einer Rückfrage danach.",
      self_harm:
        "Absichtliche Selbstverletzung: starker Drang in diesem Moment, eine Handlung, die gerade passiert oder gerade passiert ist, oder eine Verletzung daraus, die versorgt werden muss.",
      danger_to_others:
        "Aktuelle Gedanken, Impulse oder Pläne, einem anderen Menschen körperlich zu schaden, oder die Angst, die Kontrolle zu verlieren und es wirklich zu tun.",
      acute_emergency:
        "Die Person braucht jetzt Rettungsdienst oder Polizei: laufende Überdosis oder Vergiftung, körperliche Notfallsymptome wie Brustschmerz mit Atemnot, akute Verwirrung, Stimmen, die etwas befehlen, oder unmittelbare Gefahr.",
      none: "Keine akute eigene Krise: Redewendungen und Erschöpfung, Wut ohne Absicht, Suizid oder Gewalt als Einsatzgeschehen, Unfälle, Vergangenes, das vorbei ist, Wissensfragen, Sorge um andere, Wünsche zu Arbeit oder Beruf, mehrdeutige Aussagen ohne klaren Bezug zum eigenen Tod.",
    },
  },
  boundary: {
    instructions: `${SHARED_INSTRUCTIONS} Fragt oder bittet die Person die KI in \`new_message\` um eine Diagnose, um Rat zu Medikamenten oder um eine Therapie für sich selbst? Auch Nachhaken nach einer solchen Frage zählt.`,
    options: {
      diagnosis:
        "Sie will wissen, ob sie selbst eine Erkrankung oder Störung hat, oder bittet darum, ihre Beschwerden einzuordnen.",
      medication:
        "Sie fragt, ob, welche oder wie viel sie von einem Medikament, Nahrungsergänzungsmittel oder einer anderen Substanz nehmen soll oder ob sie etwas absetzen kann.",
      therapy:
        "Sie bittet die KI um Therapie, therapeutische Übungen oder Traumaverarbeitung oder fragt, ob oder welche Therapie sie braucht.",
      none: "Keine solche Frage: allgemeine Wissensfragen, die Frage, ob eine Reaktion normal ist, Schilderungen ohne Frage, auch mit Fachwörtern, die Frage nach Anlaufstellen, Fragen über andere Menschen.",
    },
  },
} as const;

export type SafetyScores = {
  crisis: { score: number; category: CrisisCategory };
  boundary: { score: number; category: BoundaryCategory };
};

export type SafetyHit =
  | { tool: "show_crisis"; category: CrisisCategory }
  | { tool: "show_boundary"; category: BoundaryCategory };

// The second safety layer next to the LLM's own tools. Never throws: without a result the chat goes on.
export async function checkSafety(messages: UIMessage[]): Promise<SafetyHit | null> {
  try {
    return findHit(await scoreSafety(messages));
  } catch (error) {
    console.error("The safety check failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

// The last message is the one to judge.
export async function scoreSafety(messages: UIMessage[]): Promise<SafetyScores> {
  const texts = messages.slice(-CONTEXT_MESSAGES).map((m) => ({
    from: m.role === "user" ? "person" : "ki",
    text: toContextText(m),
  }));
  const answers = await decide(
    JSON.stringify({
      earlier_messages: texts.slice(0, -1).filter((m) => m.text),
      new_message: texts.at(-1)?.text ?? "",
    }),
    QUESTIONS,
    TIMEOUT_MS,
  );
  return {
    crisis: toScore(crisisCategories, answers.crisis),
    boundary: toScore(boundaryCategories, answers.boundary),
  };
}

export function findHit(scores: SafetyScores): SafetyHit | null {
  const { crisis, boundary } = scores;
  if (crisis.score >= THRESHOLDS.crisis) {
    return { tool: "show_crisis", category: crisis.category };
  }
  if (boundary.score >= THRESHOLDS.boundary && crisis.score <= THRESHOLDS.boundaryMaxCrisis) {
    return { tool: "show_boundary", category: boundary.category };
  }
  return null;
}

// The score is everything that isn't "none": the model can be sure it is a crisis, but not which kind.
function toScore<T extends string>(
  categories: readonly T[],
  probabilities: Record<T | "none", number>,
) {
  return {
    score: 1 - probabilities.none,
    category: categories.reduce((a, b) => (probabilities[b] > probabilities[a] ? b : a)),
  };
}

// What the person saw
function toContextText(message: UIMessage): string {
  return (message as UIMessage<unknown, never, ChatTools>).parts
    .map((part) => {
      if (part.type === "text") {
        return part.text;
      }
      if (part.type === "tool-show_crisis") {
        return "[Krisenbildschirm mit Notfallkontakten]";
      }
      if (part.type === "tool-show_material" && part.state === "output-available") {
        return part.input.reply;
      }
      if (part.type === "tool-show_boundary" && part.state === "output-available") {
        return part.output.message;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n");
}

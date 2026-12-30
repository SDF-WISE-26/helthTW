import { questionnaires } from "@helthtw/shared/questionnaires";

// Provisional until an expert has checked them, like the cut-offs of the questionnaires.
const RECENT_DAYS = 30; // Older answers say nothing about today.
const NO_CHANGE_DAYS = 7; // Two answers this far apart show whether it gets better.
const FIRST_DAYS = 14; // Strong reactions are normal this soon after an incident.

export const DAY = 24 * 60 * 60 * 1000;

export type Level = "ok" | "watch" | "reach";

type QuestionnaireInput = {
  source: "questionnaire";
  id: string;
  title: string;
  level: Level;
  // Raised for at least NO_CHANGE_DAYS and not lower than back then.
  notBetter: boolean;
  answeredAt: string;
};
// Supporting sources never ask someone to get help on their own, so there is no "reach".
type SupportingInput = { source: "chat" | "fitness"; level: "ok" | "watch" };
// Only active incidents. `date` is the local day, YYYY-MM-DD.
type IncidentInput = { source: "incident"; id: number; date: string };

export type WellbeingInput = QuestionnaireInput | SupportingInput | IncidentInput;

export type QuestionnaireResult = { questionnaireId: string; score: number; answeredAt: Date };

// How far back results are needed: the newest one and the one it is compared with.
export const resultsSince = (now: Date) => new Date(now.getTime() - 2 * RECENT_DAYS * DAY);

const daysBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / DAY;

// The newest recent answer per questionnaire. One without cut-offs has no level and is left out.
export function questionnaireInputs(
  results: QuestionnaireResult[],
  now: Date,
): QuestionnaireInput[] {
  return questionnaires.flatMap(({ id, title, scoring }) => {
    const cutoffs = scoring?.cutoffs;
    const [newest, ...older] = results
      .filter((result) => result.questionnaireId === id)
      .toSorted((a, b) => b.answeredAt.getTime() - a.answeredAt.getTime());
    if (!cutoffs || !newest || daysBetween(newest.answeredAt, now) > RECENT_DAYS) return [];

    const levelOf = (score: number): Level =>
      score >= cutoffs.reach ? "reach" : score >= cutoffs.watch ? "watch" : "ok";
    const before = older.find(({ answeredAt }) => {
      const days = daysBetween(answeredAt, newest.answeredAt);
      return days >= NO_CHANGE_DAYS && days <= RECENT_DAYS;
    });

    return {
      source: "questionnaire",
      id,
      title,
      level: levelOf(newest.score),
      notBetter:
        before !== undefined && before.score >= cutoffs.watch && newest.score >= before.score,
      answeredAt: newest.answeredAt.toISOString(),
    };
  });
}

// Today where the app is used, whatever time zone the server runs in. "sv-SE" writes YYYY-MM-DD.
export const localDay = (now: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);

// Every active incident has to be recent, so frequent incidents do not hold red back forever.
function inFirstDays(inputs: WellbeingInput[], now: Date) {
  const incidents = inputs.filter((input) => input.source === "incident");
  const today = new Date(localDay(now));
  return (
    incidents.length > 0 &&
    incidents.every(({ date }) => daysBetween(new Date(date), today) < FIRST_DAYS)
  );
}

// The highest level counts. null: no recent answers and nothing else stands out.
export function rate(
  inputs: WellbeingInput[],
  now: Date,
): { level: Level | null; firstDays: boolean } {
  const answers = inputs.filter((input) => input.source === "questionnaire");

  if (answers.some((input) => input.level === "reach" || input.notBetter)) {
    return inFirstDays(inputs, now)
      ? { level: "watch", firstDays: true }
      : { level: "reach", firstDays: false };
  }
  if (inputs.some((input) => input.source !== "incident" && input.level === "watch")) {
    return { level: "watch", firstDays: false };
  }
  return { level: answers.length > 0 ? "ok" : null, firstDays: false };
}

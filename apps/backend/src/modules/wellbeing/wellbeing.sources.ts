import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { db } from "../../db";
import { incidentsTable, questionnaireResponsesTable } from "../../db/schema";
import {
  DAY,
  localDay,
  questionnaireInputs,
  resultsSince,
  type Level,
  type QuestionnaireResult,
  type WellbeingInput,
} from "./wellbeing.rules";

// What counts towards the wellbeing level. A new source is one more entry in `sources`.
type Source = {
  own: (accountId: string, now: Date) => Promise<WellbeingInput[]>;
  // Made up, one per level, to show the page while sources are missing.
  example: (level: Level, now: Date) => WellbeingInput[];
};

const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * DAY);

const questionnaireSource: Source = {
  own: async (accountId, now) => {
    const rows = await db
      .select({
        questionnaireId: questionnaireResponsesTable.questionnaireId,
        score: questionnaireResponsesTable.score,
        answeredAt: questionnaireResponsesTable.createdAt,
      })
      .from(questionnaireResponsesTable)
      .where(
        and(
          eq(questionnaireResponsesTable.accountId, accountId),
          gte(questionnaireResponsesTable.createdAt, resultsSince(now)),
        ),
      );
    // Questionnaires without scoring have no score.
    return questionnaireInputs(
      rows.flatMap(({ score, ...row }) => (score === null ? [] : { ...row, score })),
      now,
    );
  },
  example: (level, now) => {
    const isi = (score: number, days: number): QuestionnaireResult => ({
      questionnaireId: "isi",
      score,
      answeredAt: daysAgo(now, days),
    });
    const results = {
      ok: [isi(4, 2)],
      watch: [isi(11, 1)],
      reach: [isi(18, 1), isi(17, 15)],
    };
    return questionnaireInputs(results[level], now);
  },
};

// Placeholder until chat summaries exist (#121).
const chatSource: Source = {
  own: async () => [],
  example: (level) => (level === "reach" ? [{ source: "chat", level: "watch" }] : []),
};

// Placeholder until fitness data can be imported (#260).
const fitnessSource: Source = {
  own: async () => [],
  example: (level) => [{ source: "fitness", level: level === "ok" ? "ok" : "watch" }],
};

const incidentSource: Source = {
  own: async (accountId) => {
    const rows = await db
      .select({ id: incidentsTable.id, date: incidentsTable.date })
      .from(incidentsTable)
      .where(and(eq(incidentsTable.accountId, accountId), isNull(incidentsTable.closedAt)))
      .orderBy(asc(incidentsTable.date));
    return rows.map((row) => ({ source: "incident", ...row }));
  },
  example: (level, now) => {
    const days = { ok: 42, watch: 5, reach: 28 }[level];
    return [{ source: "incident", id: 0, date: localDay(daysAgo(now, days)) }];
  },
};

// In the order the page lists them.
export const sources: Source[] = [questionnaireSource, chatSource, fitnessSource, incidentSource];

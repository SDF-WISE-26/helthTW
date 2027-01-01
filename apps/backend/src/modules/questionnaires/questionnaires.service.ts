import { and, eq } from "drizzle-orm";
import {
  questionnaires,
  scoreAnswers,
  type Answers,
  type QuestionnaireTemplate,
} from "@helthtw/shared/questionnaires";
import { db } from "../../db";
import { questionnaireDraftsTable, questionnaireResponsesTable } from "../../db/schema";
import { ApiError } from "../../lib/errors";

export const findQuestionnaire = (id: string) => {
  const questionnaire = questionnaires.find((q) => q.id === id);
  if (!questionnaire) throw new ApiError(404, "not_found", "Questionnaire not found");
  return questionnaire;
};

// The draft goes away in the same transaction: no stale draft after a successful send.
export const saveResponse = async (
  accountId: string,
  questionnaire: QuestionnaireTemplate,
  answers: Answers,
) =>
  db.transaction(async (tx) => {
    const [response] = await tx
      .insert(questionnaireResponsesTable)
      .values({
        accountId,
        questionnaireId: questionnaire.id,
        answers,
        score: scoreAnswers(questionnaire, answers),
      })
      .returning({ id: questionnaireResponsesTable.id });
    await tx
      .delete(questionnaireDraftsTable)
      .where(
        and(
          eq(questionnaireDraftsTable.accountId, accountId),
          eq(questionnaireDraftsTable.questionnaireId, questionnaire.id),
        ),
      );
    return response;
  });

// One draft per account and questionnaire: saving again replaces the answers.
export const saveDraft = async (accountId: string, questionnaireId: string, answers: Answers) => {
  await db
    .insert(questionnaireDraftsTable)
    .values({ accountId, questionnaireId, answers })
    .onConflictDoUpdate({
      target: [questionnaireDraftsTable.accountId, questionnaireDraftsTable.questionnaireId],
      set: { answers, updatedAt: new Date() },
    });
};

export const getDraft = async (accountId: string, questionnaireId: string) => {
  const [draft] = await db
    .select({ answers: questionnaireDraftsTable.answers })
    .from(questionnaireDraftsTable)
    .where(
      and(
        eq(questionnaireDraftsTable.accountId, accountId),
        eq(questionnaireDraftsTable.questionnaireId, questionnaireId),
      ),
    );
  return draft?.answers ?? null;
};

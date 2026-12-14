import {
  questionnaires,
  scoreAnswers,
  type Answers,
  type QuestionnaireTemplate,
} from "@helthtw/shared/questionnaires";
import { db } from "../../db";
import { questionnaireResponsesTable } from "../../db/schema";
import { ApiError } from "../../lib/errors";

export const findQuestionnaire = (id: string) => {
  const questionnaire = questionnaires.find((q) => q.id === id);
  if (!questionnaire) throw new ApiError(404, "not_found", "Questionnaire not found");
  return questionnaire;
};

export const saveResponse = async (
  accountId: string,
  questionnaire: QuestionnaireTemplate,
  answers: Answers,
) => {
  const [response] = await db
    .insert(questionnaireResponsesTable)
    .values({
      accountId,
      questionnaireId: questionnaire.id,
      answers,
      score: scoreAnswers(questionnaire, answers),
    })
    .returning({ id: questionnaireResponsesTable.id });
  return response;
};

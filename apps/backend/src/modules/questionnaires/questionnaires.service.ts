import {
  scoreAnswers,
  type Answers,
  type QuestionnaireTemplate,
} from "@helthtw/shared/questionnaires";
import { db } from "../../db";
import { questionnaireResponsesTable } from "../../db/schema";

// `answers` are health data: never log them.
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

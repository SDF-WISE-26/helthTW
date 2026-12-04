import { answersSchema, checkAnswers, questionnaires } from "@helthtw/shared/questionnaires";
import { Hono } from "hono";
import { z } from "zod";
import { ApiError } from "../../lib/errors";
import { requireAccount } from "../../middleware/require-account";
import { saveResponse } from "./questionnaires.service";

const findQuestionnaire = (id: string) => {
  const questionnaire = questionnaires.find((q) => q.id === id);
  if (!questionnaire) throw new ApiError(404, "not_found", "Questionnaire not found");
  return questionnaire;
};

const responseBody = z.strictObject({ answers: answersSchema });

export const questionnairesRoutes = new Hono()
  .get("/", (c) => c.json(questionnaires, 200))
  .get("/:id", (c) => c.json(findQuestionnaire(c.req.param("id")), 200))
  .post("/:id/responses", requireAccount, async (c) => {
    const questionnaire = findQuestionnaire(c.req.param("id"));
    const body = responseBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) throw new ApiError(400, "invalid_body", "Invalid request body");
    const problems = checkAnswers(questionnaire, body.data.answers);
    if (problems.length > 0)
      throw new ApiError(400, "invalid_answers", "Invalid answers", problems);
    const response = await saveResponse(c.get("accountId"), questionnaire, body.data.answers);
    return c.json(response, 201);
  });

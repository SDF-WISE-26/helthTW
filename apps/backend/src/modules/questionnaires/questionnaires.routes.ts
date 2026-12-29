import { answersSchema, checkAnswers, questionnaires } from "@helthtw/shared/questionnaires";
import { Hono } from "hono";
import { z } from "zod";
import { ApiError } from "../../lib/errors";
import { validate } from "../../lib/validate";
import { requireAccount } from "../../middleware/require-account";
import { findQuestionnaire, getDraft, saveDraft, saveResponse } from "./questionnaires.service";

const responseBody = z.strictObject({ answers: answersSchema });

export const questionnairesRoutes = new Hono()
  .get("/", (c) => c.json(questionnaires, 200))
  .get("/:id", (c) => c.json(findQuestionnaire(c.req.param("id")), 200))
  .post("/:id/responses", requireAccount, validate("json", responseBody), async (c) => {
    const questionnaire = findQuestionnaire(c.req.param("id"));
    const { answers } = c.req.valid("json");
    const problems = checkAnswers(questionnaire, answers);
    if (problems.length > 0)
      throw new ApiError(400, "invalid_answers", "Invalid answers", problems);
    const response = await saveResponse(c.get("accountId"), questionnaire, answers);
    return c.json(response, 201);
  })
  .get("/:id/draft", requireAccount, async (c) => {
    const questionnaire = findQuestionnaire(c.req.param("id"));
    const answers = await getDraft(c.get("accountId"), questionnaire.id);
    return c.json({ answers: answers ?? {} }, 200);
  })
  .put("/:id/draft", requireAccount, validate("json", responseBody), async (c) => {
    const questionnaire = findQuestionnaire(c.req.param("id"));
    const { answers } = c.req.valid("json");
    // A draft may be incomplete: only "missing" is allowed, unknown or invalid answers are not.
    const problems = checkAnswers(questionnaire, answers).filter(
      (problem) => !problem.startsWith("Missing answer"),
    );
    if (problems.length > 0)
      throw new ApiError(400, "invalid_answers", "Invalid answers", problems);
    await saveDraft(c.get("accountId"), questionnaire.id, answers);
    return c.body(null, 204);
  });

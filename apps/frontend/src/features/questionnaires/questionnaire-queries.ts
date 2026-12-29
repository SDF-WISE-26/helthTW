import { useMutation } from "@tanstack/react-query";
import type { Answers } from "@helthtw/shared/questionnaires";
import { api } from "@/api";

async function sendAnswers(questionnaireId: string, answers: Answers) {
  const res = await api.api.v1.questionnaires[":id"].responses.$post({
    param: { id: questionnaireId },
    json: { answers },
  });
  if (!res.ok) throw new Error(`Saving the answers failed: ${res.status}`);
  return res.json();
}

export const useSubmitAnswers = (questionnaireId: string) =>
  useMutation({ mutationFn: (answers: Answers) => sendAnswers(questionnaireId, answers) });

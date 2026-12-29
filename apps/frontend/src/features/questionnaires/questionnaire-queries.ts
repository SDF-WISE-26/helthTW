import { queryOptions, useMutation } from "@tanstack/react-query";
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

async function fetchDraft(questionnaireId: string): Promise<Answers> {
  const res = await api.api.v1.questionnaires[":id"].draft.$get({
    param: { id: questionnaireId },
  });
  if (!res.ok) throw new Error(`Loading the draft failed: ${res.status}`);
  return (await res.json()).answers;
}

async function sendDraft(questionnaireId: string, answers: Answers) {
  const res = await api.api.v1.questionnaires[":id"].draft.$put({
    param: { id: questionnaireId },
    json: { answers },
  });
  if (!res.ok) throw new Error(`Saving the draft failed: ${res.status}`);
}

// gcTime 0: no old draft stays in memory, every opening asks the server again.
export const draftQueryOptions = (questionnaireId: string) =>
  queryOptions({
    queryKey: ["questionnaire-draft", questionnaireId],
    queryFn: () => fetchDraft(questionnaireId),
    gcTime: 0,
  });

export const useSubmitAnswers = (questionnaireId: string) =>
  useMutation({ mutationFn: (answers: Answers) => sendAnswers(questionnaireId, answers) });

export const useSaveDraft = (questionnaireId: string) =>
  useMutation({ mutationFn: (answers: Answers) => sendDraft(questionnaireId, answers) });

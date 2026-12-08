import type { IncidentStepType } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";

async function completeStep(incidentId: string, type: IncidentStepType) {
  const res = await api.api.v1.incidents[":id"].steps[":type"].$patch({
    param: { id: incidentId, type },
    json: { done: true },
  });
  if (!res.ok) throw new Error(`Completing the step failed: ${res.status}`);
  return res.json();
}

export function useCompleteStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ incidentId, type }: { incidentId: string; type: IncidentStepType }) =>
      completeStep(incidentId, type),
    // Progress, list and home card read the steps.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["incidents"] }),
  });
}

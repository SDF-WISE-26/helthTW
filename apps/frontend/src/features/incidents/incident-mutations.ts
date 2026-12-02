import type { IncidentStepType } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";

// Changes to an existing incident. #141 adds edit, close and delete here.

// The only place that knows how a step is checked off, so a new endpoint is changed here alone.
async function completeStep(incidentId: string, type: IncidentStepType) {
  const res = await api.api.v1.incidents[":id"].steps[":type"].$patch({
    param: { id: incidentId, type },
    json: { done: true },
  });
  if (!res.ok) throw new Error(`Completing the step failed: ${res.status}`);
  return res.json();
}

// Checks off a step. The server keeps the first time, so calling it again changes nothing.
export function useCompleteStep() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ incidentId, type }: { incidentId: string; type: IncidentStepType }) =>
      completeStep(incidentId, type),
    // Progress, list and home card read the steps.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["incidents"] }),
  });
}

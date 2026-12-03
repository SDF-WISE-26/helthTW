import type { IncidentStepType, UpdateIncident } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api } from "@/api";
import { incidentQuery, incidentsKey, incidentsQuery } from "./incident-queries";

// Changes to an existing incident: checking off a step, editing, closing and deleting.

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

async function updateIncident(incidentId: string, changes: UpdateIncident) {
  const res = await api.api.v1.incidents[":id"].$patch({
    param: { id: incidentId },
    json: changes,
  });
  if (!res.ok) throw new Error(`Updating the incident failed: ${res.status}`);
  return res.json();
}

// Edits date, time and note, or closes and reopens (`closed`). Offline it fails at once instead
// of pausing until the network is back, like recording: the person sees it and nothing is sent
// behind their back.
export function useUpdateIncident(incidentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: (changes: UpdateIncident) => updateIncident(incidentId, changes),
    onSuccess: (incident) => {
      // The answer is the changed incident: the detail shows it at once, without a refetch in
      // which the switch would jump back. The list refetches, closing changes its order.
      queryClient.setQueryData(incidentQuery(incidentId).queryKey, incident);
      void queryClient.invalidateQueries({ queryKey: incidentsKey, exact: true });
    },
  });
}

async function deleteIncident(incidentId: string) {
  const res = await api.api.v1.incidents[":id"].$delete({ param: { id: incidentId } });
  const status: number = res.status;
  // Already gone (e.g. deleted on another device) is what the person wanted.
  if (!res.ok && status !== 404) throw new Error(`Deleting the incident failed: ${status}`);
}

// Deletes an incident with its steps and note. The list drops it at once and refetches.
export function useDeleteIncident(incidentId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    networkMode: "always",
    mutationFn: () => deleteIncident(incidentId),
    onSuccess: () => {
      queryClient.setQueryData(incidentsQuery.queryKey, (incidents) =>
        // As numbers: the URL may say "01" for incident 1, the API accepts both.
        incidents?.filter((incident) => incident.id !== Number(incidentId)),
      );
      void queryClient.invalidateQueries({ queryKey: incidentsKey, exact: true });
    },
  });

  // The incident's own query, with its note, goes once the page that deleted it is left. Not
  // earlier: the open page would refetch and only find a 404. A step forward to that page later
  // loads it again and shows "not found".
  const deleted = mutation.isSuccess;
  useEffect(() => {
    if (!deleted) return;
    return () =>
      queryClient.removeQueries({ queryKey: incidentQuery(incidentId).queryKey, exact: true });
  }, [deleted, incidentId, queryClient]);

  return mutation;
}

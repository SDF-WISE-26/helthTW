import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "@/api";

// Every write (saving in #65, checking off a step in #66) invalidates this key, so the list and
// the home card refresh. Import it rather than writing ["incidents"] out.
export const incidentsKey = ["incidents"] as const;

async function fetchIncidents() {
  const res = await api.api.v1.incidents.$get();
  if (!res.ok) throw new Error(`Loading the incidents failed: ${res.status}`);
  return (await res.json()).items;
}

export type Incident = Awaited<ReturnType<typeof fetchIncidents>>[number];
export type IncidentStep = Incident["steps"][number];

export const isActive = (incident: Pick<Incident, "closedAt">) => incident.closedAt === null;

// Own incidents, active first, then newest first (sorted by the backend).
export const incidentsQuery = queryOptions({ queryKey: incidentsKey, queryFn: fetchIncidents });

// Split once for every view that shows active and closed ones apart (list, home card).
const byStatus = (all: Incident[]) => ({
  all,
  active: all.filter(isActive),
  closed: all.filter((incident) => !isActive(incident)),
});
export const useIncidents = () => useQuery({ ...incidentsQuery, select: byStatus });

// Someone else's or a missing incident is a 404, an id that is no number a 400: both not found.
export class IncidentNotFoundError extends Error {}

async function fetchIncident(id: string) {
  const res = await api.api.v1.incidents[":id"].$get({ param: { id } });
  const status: number = res.status;
  if (status === 404 || status === 400) throw new IncidentNotFoundError(`Incident ${id} not found`);
  if (!res.ok) throw new Error(`Loading the incident failed: ${status}`);
  return res.json();
}

// One incident, under the list's key: invalidating ["incidents"] refreshes it too.
export const incidentQuery = (id: string) =>
  queryOptions({
    queryKey: [...incidentsKey, id],
    queryFn: () => fetchIncident(id),
    // Not found stays not found, only other errors are worth trying again (three times, the default).
    retry: (failures, error) => !(error instanceof IncidentNotFoundError) && failures < 3,
  });
export const useIncident = (id: string) => useQuery(incidentQuery(id));

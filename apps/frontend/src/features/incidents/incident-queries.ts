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

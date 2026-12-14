import { ListRowLink } from "@/components/patterns/list-row";
import { formatIncidentDate, incidentMeta } from "./incident-format";
import { IncidentProgress } from "./incident-progress";
import { isActive, type Incident } from "./incident-queries";

// The note is health data and stays on the detail page.
export function IncidentRow({ incident }: { incident: Incident }) {
  const closed = !isActive(incident);

  return (
    <ListRowLink
      to="/incidents/$incidentId"
      params={{ incidentId: String(incident.id) }}
      title={formatIncidentDate(incident.date)}
      description={incidentMeta(incident)}
      meta={incident.steps.length > 0 && <IncidentProgress steps={incident.steps} muted={closed} />}
      muted={closed}
    />
  );
}

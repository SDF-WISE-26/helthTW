import { createFileRoute } from "@tanstack/react-router";
import { IncidentDetail } from "@/features/incidents/incident-detail";

// An index route, not $incidentId.tsx: that would become the layout of /tips and /edit.
export const Route = createFileRoute("/incidents/$incidentId/")({
  component: IncidentPage,
});

function IncidentPage() {
  const { incidentId } = Route.useParams();
  return <IncidentDetail incidentId={incidentId} />;
}

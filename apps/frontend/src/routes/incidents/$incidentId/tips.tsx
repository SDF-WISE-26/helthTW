import { createFileRoute } from "@tanstack/react-router";
import { IncidentTips } from "@/features/incidents/incident-tips";

export const Route = createFileRoute("/incidents/$incidentId/tips")({
  component: TipsPage,
});

function TipsPage() {
  const { incidentId } = Route.useParams();
  return <IncidentTips incidentId={incidentId} />;
}

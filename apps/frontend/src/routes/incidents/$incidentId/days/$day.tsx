import { createFileRoute } from "@tanstack/react-router";
import { IncidentDay } from "@/features/incidents/incident-day-page";

export const Route = createFileRoute("/incidents/$incidentId/days/$day")({
  component: IncidentDayRoute,
});

function IncidentDayRoute() {
  const { incidentId, day } = Route.useParams();
  return <IncidentDay incidentId={incidentId} day={Number(day)} />;
}

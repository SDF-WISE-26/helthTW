import { createFileRoute } from "@tanstack/react-router";
import { IncidentTips } from "@/features/incidents/incident-tips";

export const Route = createFileRoute("/incidents/$incidentId/tips")({
  component: IncidentTips,
});

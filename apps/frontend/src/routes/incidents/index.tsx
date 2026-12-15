import { createFileRoute } from "@tanstack/react-router";
import { IncidentList } from "@/features/incidents/incident-list";

export const Route = createFileRoute("/incidents/")({
  component: IncidentList,
});

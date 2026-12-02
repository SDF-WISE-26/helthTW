import { createFileRoute } from "@tanstack/react-router";
import { RecordIncident } from "@/features/incidents/record-incident";

export const Route = createFileRoute("/incidents/new")({
  component: RecordIncident,
});

import { createFileRoute } from "@tanstack/react-router";
import { EditIncident } from "@/features/incidents/edit-incident";

export const Route = createFileRoute("/incidents/$incidentId/edit")({
  component: EditPage,
});

function EditPage() {
  const { incidentId } = Route.useParams();
  return <EditIncident incidentId={incidentId} />;
}

import { createFileRoute } from "@tanstack/react-router";
import { RecordIncident } from "@/features/incidents/record-incident";
import { InstallHint } from "@/features/install/install-hint";

export const Route = createFileRoute("/incidents/new")({
  component: NewIncidentPage,
});

function NewIncidentPage() {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <RecordIncident />
      </div>
      <InstallHint iosOnly />
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { IncidentTips } from "@/features/incidents/incident-tips";
import { InstallHint } from "@/features/install/install-hint";

export const Route = createFileRoute("/incidents/$incidentId/tips")({
  component: IncidentTipsPage,
});

function IncidentTipsPage() {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <IncidentTips />
      </div>
      <InstallHint iosOnly />
    </>
  );
}

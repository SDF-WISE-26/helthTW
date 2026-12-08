import { createFileRoute } from "@tanstack/react-router";
import { ActiveIncidentsCard } from "@/features/incidents/active-incidents-card";
import { RecordIncidentButton } from "@/features/incidents/record-incident-button";
import { InstallHint } from "@/features/install/install-hint";
import { beforeHomeLoad } from "@/features/onboarding/onboarding-navigation";
import { WellbeingTile } from "@/features/wellbeing/wellbeing-tile";

export const Route = createFileRoute("/_tabs/")({
  beforeLoad: beforeHomeLoad,
  component: Start,
});

function Start() {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <h1 className="text-2xl font-bold">Willkommen</h1>
        <WellbeingTile />
        <ActiveIncidentsCard />
        <RecordIncidentButton />
      </div>
      <InstallHint dismissible />
    </>
  );
}

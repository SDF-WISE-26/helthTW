import { createFileRoute } from "@tanstack/react-router";
import { ActiveIncidentsCard } from "@/features/incidents/active-incidents-card";
import { RecordIncidentButton } from "@/features/incidents/record-incident-button";
import { beforeHomeLoad } from "@/features/onboarding/onboarding-navigation";
import { WellbeingTile } from "@/features/wellbeing/wellbeing-tile";

export const Route = createFileRoute("/_tabs/")({
  beforeLoad: beforeHomeLoad,
  component: Start,
});

function Start() {
  return (
    <>
      <h1 className="text-2xl font-bold">Willkommen</h1>
      <WellbeingTile />
      <ActiveIncidentsCard />
      <RecordIncidentButton />
    </>
  );
}

import { CheckInPreview } from "@/features/questionnaires/check-in-card";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/patterns/page-header";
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
      <PageHeader title="Willkommen" />
      <WellbeingTile />
      <ActiveIncidentsCard />
      <CheckInPreview />
      <InstallHint dismissible />
      <RecordIncidentButton />
    </>
  );
}

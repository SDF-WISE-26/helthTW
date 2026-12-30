import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/patterns/page-header";
import { ActiveIncidentsCard } from "@/features/incidents/active-incidents-card";
import { RecordIncidentButton } from "@/features/incidents/record-incident-button";
import { InstallHint } from "@/features/install/install-hint";
import { beforeHomeLoad } from "@/features/onboarding/onboarding-navigation";
import { useWellbeing } from "@/features/wellbeing/wellbeing-query";
import { WellbeingTile } from "@/features/wellbeing/wellbeing-tile";

export const Route = createFileRoute("/_tabs/")({
  beforeLoad: beforeHomeLoad,
  component: Start,
});

function Start() {
  const { data: wellbeing } = useWellbeing();

  return (
    <>
      <PageHeader title="Willkommen" />
      <WellbeingTile />
      <ActiveIncidentsCard />
      <InstallHint dismissible />
      {/* On red, calling someone comes first. */}
      <RecordIncidentButton secondary={wellbeing?.level === "reach"} />
    </>
  );
}

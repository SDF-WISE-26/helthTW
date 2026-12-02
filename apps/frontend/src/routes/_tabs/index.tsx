import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { ActiveIncidentsCard } from "@/features/incidents/active-incidents-card";
import { beforeHomeLoad } from "@/features/onboarding/onboarding-navigation";

export const Route = createFileRoute("/_tabs/")({
  beforeLoad: beforeHomeLoad,
  component: Start,
});

function Start() {
  return (
    <>
      <h1 className="text-2xl font-bold">Willkommen</h1>
      <Button asChild variant="outline" size="lg">
        <Link to="/wellbeing">Wellbeing Score</Link>
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link to="/incidents/new">{incidentsContent.recordButton}</Link>
      </Button>
      <ActiveIncidentsCard />
    </>
  );
}

import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { InstallHint } from "@/features/install/install-hint";
import { beforeHomeLoad } from "@/features/onboarding/onboarding-navigation";

export const Route = createFileRoute("/_tabs/")({
  beforeLoad: beforeHomeLoad,
  component: Start,
});

function Start() {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        <h1 className="text-2xl font-bold">Willkommen</h1>
        <Button asChild variant="outline" size="lg">
          <Link to="/wellbeing">Wellbeing Score</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/incidents/new">{incidentsContent.recordButton}</Link>
        </Button>
      </div>
      <InstallHint dismissible />
    </>
  );
}

import { Link, createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { FeatureTile } from "@/components/patterns/feature-tile";
import { PageHeader } from "@/components/patterns/page-header";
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
      <PageHeader title="Willkommen" />
      {/* Placeholder for the wellbeing score (#73). */}
      <FeatureTile
        to="/wellbeing"
        eyebrow="Wellbeing Score"
        title="Hier siehst du bald, wie es dir geht."
        cta="Ansehen"
        shapes={1}
      />
      <InstallHint dismissible />
      <BottomActions>
        <Button asChild size="lg">
          <Link to="/incidents/new">
            <Plus aria-hidden="true" />
            {incidentsContent.recordButton}
          </Link>
        </Button>
      </BottomActions>
    </>
  );
}

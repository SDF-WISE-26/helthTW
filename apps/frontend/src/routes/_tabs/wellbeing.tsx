import { createFileRoute } from "@tanstack/react-router";
import { Activity, Phone } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";

export const Route = createFileRoute("/_tabs/wellbeing")({
  component: Wellbeing,
});

// Placeholder until #73: score, recommendation and what went into it.
function Wellbeing() {
  return (
    <>
      <PageHeader title="Wellbeing" />
      <EmptyState
        icon={Activity}
        title="Hier siehst du bald, wie es dir geht."
        description="Dein Score, eine Empfehlung und was eingeflossen ist."
      />
      <SectionCard>
        <ListRowLink to="/info" icon={Phone} title="Kontakt anrufen" />
      </SectionCard>
    </>
  );
}

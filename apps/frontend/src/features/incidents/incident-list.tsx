import { Activity, Archive } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { AccordionSectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { useIncidents } from "./incident-queries";
import { IncidentRow } from "./incident-row";
import { RecordIncidentButton } from "./record-incident-button";

const content = incidentsContent.list;

export function IncidentList() {
  return (
    <>
      <PageHeader title={content.title} />
      <IncidentListBody />
    </>
  );
}

function IncidentListBody() {
  const incidents = useIncidents();

  // A failed refetch keeps the list that is already there.
  if (!incidents.data) {
    if (!incidents.isError) return null;
    return (
      <StatusBanner
        tone="reach"
        title={content.loadError}
        description={content.loadErrorHint}
        action={
          <Button variant="link" size="sm" onClick={() => void incidents.refetch()}>
            {content.retry}
          </Button>
        }
      />
    );
  }

  const { all, active, closed } = incidents.data;
  if (all.length === 0) {
    return (
      <>
        <EmptyState title={content.empty} />
        <RecordIncidentButton />
      </>
    );
  }

  return (
    <Accordion type="single" collapsible defaultValue="active" className="gap-3">
      <AccordionSectionCard
        value="active"
        icon={Activity}
        title={content.active}
        unit={content.unit}
        empty={content.noneActive}
      >
        {active.map((incident) => (
          <IncidentRow key={incident.id} incident={incident} />
        ))}
      </AccordionSectionCard>
      <AccordionSectionCard
        value="archive"
        icon={Archive}
        title={content.archive}
        unit={content.unit}
        empty={content.noneClosed}
        muted
      >
        {closed.map((incident) => (
          <IncidentRow key={incident.id} incident={incident} />
        ))}
      </AccordionSectionCard>
    </Accordion>
  );
}

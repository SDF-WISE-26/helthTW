import { CardFooterLink, SectionCard } from "@/components/patterns/section-card";
import { incidentsContent } from "@/content/incidents";
import { useIncidents } from "./incident-queries";
import { IncidentRow } from "./incident-row";

const content = incidentsContent.list;
const shownOnHome = 3;

// Keep home usable while loading and on errors. The full list has its own retry.
export function ActiveIncidentsCard() {
  const { data } = useIncidents();
  if (!data) return null;

  const { all, active } = data;
  return (
    <SectionCard
      title={content.homeTitle}
      empty={all.length === 0 ? content.empty : content.noneActive}
      footer={
        all.length > 0 && <CardFooterLink to="/incidents">{content.all(all.length)}</CardFooterLink>
      }
    >
      {active.slice(0, shownOnHome).map((incident) => (
        <IncidentRow key={incident.id} incident={incident} />
      ))}
    </SectionCard>
  );
}

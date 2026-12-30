import { Link } from "@tanstack/react-router";
import { ClipboardList, Info, ListTodo } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { ListRow } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { aftercareDate, aftercareDay, aftercareDays } from "./incident-day";
import { formatDay } from "./incident-format";
import { IncidentLoader } from "./incident-loader";

const content = incidentsContent.day;

// What each day holds. Placeholders until the features exist: articles for the day, a daily
// task and due questionnaires (#67, #140).
const parts = [
  { icon: Info, title: content.parts.info },
  { icon: ListTodo, title: content.parts.task },
  { icon: ClipboardList, title: content.parts.questionnaire },
];

// One day of an incident's aftercare, opened from "heute" on the detail page.
export function IncidentDay({ incidentId, day }: { incidentId: string; day: number }) {
  return (
    <IncidentLoader incidentId={incidentId}>
      {(incident) => {
        // Only days up to today: later ones have nothing yet. A typed URL can ask for any.
        if (
          !Number.isInteger(day) ||
          day < 1 ||
          day > aftercareDays ||
          day > aftercareDay(incident.date)
        ) {
          return (
            <EmptyState
              title={content.later.title}
              description={content.later.text}
              action={
                <Button asChild>
                  <Link to="/incidents/$incidentId" params={{ incidentId }}>
                    {content.later.back}
                  </Link>
                </Button>
              }
            />
          );
        }
        return (
          <>
            <PageHeader
              title={incidentsContent.list.day(day)}
              description={formatDay(aftercareDate(incident.date, day))}
            />
            <SectionCard>
              {parts.map((part) => (
                <ListRow
                  key={part.title}
                  icon={part.icon}
                  title={part.title}
                  description={content.soon}
                  muted
                />
              ))}
            </SectionCard>
          </>
        );
      }}
    </IncidentLoader>
  );
}

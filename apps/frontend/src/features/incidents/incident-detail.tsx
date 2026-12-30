import { Link } from "@tanstack/react-router";
import type { IncidentStepType } from "@helthtw/shared/incidents";
import { Circle, CircleCheck, Lock, MessageCircle, Pencil } from "lucide-react";
import { ListRow, ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { IncidentClosedSwitch, IncidentDelete } from "./incident-actions";
import { aftercareDay } from "./incident-day";
import { formatIncidentDate, incidentMeta } from "./incident-format";
import { IncidentLoader } from "./incident-loader";
import { isActive, type Incident } from "./incident-queries";
import { IncidentTimeline } from "./incident-timeline";

const content = incidentsContent.detail;

// Where each step is done. Opening the tips checks off their step there (#66), not here.
const stepPages = {
  tips: "/incidents/$incidentId/tips",
} as const satisfies Record<IncidentStepType, string>;

// One incident: its days of aftercare, the steps, the note, and closing, editing and deleting it.
export function IncidentDetail({ incidentId }: { incidentId: string }) {
  return (
    <IncidentLoader incidentId={incidentId}>
      {(incident) => (
        <>
          <IncidentHeading incident={incident} />
          <IncidentTimeline
            incidentId={incidentId}
            today={aftercareDay(incident.date)}
            active={isActive(incident)}
          />
          <IncidentSteps incident={incident} />
          {incident.note && <IncidentNote note={incident.note} />}
          {/* The id from the URL, not incident.id: the cache entry is the one this page reads. */}
          <IncidentClosedSwitch incidentId={incidentId} incident={incident} />
          <IncidentDelete incidentId={incidentId} />
          <IncidentChatButton />
        </>
      )}
    </IncidentLoader>
  );
}

// Sticks to the bottom right while scrolling and comes last in the page, so at the end it sits
// below the delete button instead of covering it. `back` gives the chat a back button.
function IncidentChatButton() {
  return (
    <Button asChild size="lg" className="sticky bottom-0 mt-auto self-end rounded-full shadow-lg">
      <Link to="/chat" state={{ back: true }}>
        <MessageCircle aria-hidden="true" />
        {content.chat}
      </Link>
    </Button>
  );
}

// Active: the day of the aftercare as title, date and time below. Closed: the date, then time
// and when it was closed, as in the list.
function IncidentHeading({ incident }: { incident: Incident }) {
  const active = isActive(incident);
  const time = incident.time ? ` · ${incidentsContent.list.time(incident.time)}` : "";

  return (
    <div className="flex items-start justify-between gap-2">
      <PageHeader
        title={
          active
            ? incidentsContent.list.day(aftercareDay(incident.date))
            : formatIncidentDate(incident.date)
        }
        description={active ? formatIncidentDate(incident.date) + time : incidentMeta(incident)}
      />
      <Button asChild variant="ghost" size="icon-lg" className="-mr-3 shrink-0">
        <Link
          to="/incidents/$incidentId/edit"
          params={{ incidentId: String(incident.id) }}
          aria-label={content.edit}
        >
          <Pencil />
        </Link>
      </Button>
    </div>
  );
}

// The steps of the aftercare, each with its state, leading to where it is done. The bar above is
// the only progress shown. The planned steps are placeholders: shown, not yet openable.
function IncidentSteps({ incident }: { incident: Incident }) {
  return (
    <Section title={content.steps.title}>
      <SectionCard>
        {incident.steps.map((step) => (
          <ListRowLink
            key={step.type}
            to={stepPages[step.type]}
            params={{ incidentId: String(incident.id) }}
            icon={step.doneAt ? CircleCheck : Circle}
            title={content.steps.names[step.type]}
            description={step.doneAt ? content.steps.done : content.steps.open}
          />
        ))}
        {content.steps.planned.map((step) => (
          <ListRow
            key={step.title}
            icon={Circle}
            title={step.title}
            description={step.when}
            muted
          />
        ))}
      </SectionCard>
    </Section>
  );
}

// The note is health data: it is shown here only, never in the list or on the home card.
function IncidentNote({ note }: { note: string }) {
  return (
    <SectionCard
      title={content.note}
      footer={
        <p className="flex items-center gap-1.5 px-4 pb-4 text-sm text-muted-foreground">
          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
          {incidentsContent.form.noteHint}
        </p>
      }
    >
      <p className="px-4 py-3 whitespace-pre-wrap wrap-break-word">{note}</p>
    </SectionCard>
  );
}

import { Link } from "@tanstack/react-router";
import type { IncidentStepType } from "@helthtw/shared/incidents";
import { Circle, CircleCheck, Lock, Pencil } from "lucide-react";
import { ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { IncidentClosedSwitch, IncidentDelete } from "./incident-actions";
import { aftercareDay } from "./incident-day";
import { formatIncidentDate, incidentMeta } from "./incident-format";
import { IncidentLoader } from "./incident-loader";
import { IncidentPhases } from "./incident-phases";
import { IncidentProgress } from "./incident-progress";
import { isActive, type Incident } from "./incident-queries";
import { IncidentTalk } from "./incident-talk";

const content = incidentsContent.detail;

// Where each step is done. Opening the tips checks off their step there (#66), not here.
const stepPages = {
  tips: "/incidents/$incidentId/tips",
} as const satisfies Record<IncidentStepType, string>;

// One incident: where its aftercare stands, the note, when to talk to someone, and closing,
// editing and deleting it.
export function IncidentDetail({ incidentId }: { incidentId: string }) {
  return (
    <IncidentLoader incidentId={incidentId}>
      {(incident) => (
        <>
          <IncidentHeading incident={incident} />
          {isActive(incident) && <IncidentPhases day={aftercareDay(incident.date)} />}
          <IncidentSteps incident={incident} />
          {incident.note && <IncidentNote note={incident.note} />}
          <IncidentTalk />
          {/* The id from the URL, not incident.id: the cache entry is the one this page reads. */}
          <IncidentClosedSwitch incidentId={incidentId} incident={incident} />
          <IncidentDelete incidentId={incidentId} />
        </>
      )}
    </IncidentLoader>
  );
}

// Active: the day of the aftercare as title, date and time below. Closed: the date, then time
// and when it was closed, as in the list.
function IncidentHeading({ incident }: { incident: Incident }) {
  const active = isActive(incident);
  const time = incident.time ? ` · ${incidentsContent.list.time(incident.time)}` : "";

  return (
    <PageHeader
      title={
        active
          ? incidentsContent.list.day(aftercareDay(incident.date))
          : formatIncidentDate(incident.date)
      }
      description={active ? formatIncidentDate(incident.date) + time : incidentMeta(incident)}
    >
      <Button asChild variant="outline" className="mt-2 self-start">
        <Link to="/incidents/$incidentId/edit" params={{ incidentId: String(incident.id) }}>
          <Pencil aria-hidden="true" />
          {content.edit}
        </Link>
      </Button>
    </PageHeader>
  );
}

// The steps of the aftercare: progress, then each step with its state, leading to where it is done.
function IncidentSteps({ incident }: { incident: Incident }) {
  return (
    <Section title={content.steps.title}>
      <IncidentProgress steps={incident.steps} muted={!isActive(incident)} />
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

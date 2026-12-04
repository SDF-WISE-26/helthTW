import { Link } from "@tanstack/react-router";
import type { IncidentStepType } from "@helthtw/shared/incidents";
import { ChevronRight, Circle, CircleCheck, Lock, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

// Active: the day of the aftercare as heading, date and time below. Closed: the date, then time
// and when it was closed, as in the list.
function IncidentHeading({ incident }: { incident: Incident }) {
  const active = isActive(incident);
  const time = incident.time ? ` · ${incidentsContent.list.time(incident.time)}` : "";

  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className={active ? "text-display" : "text-title"}>
          {active
            ? incidentsContent.list.day(aftercareDay(incident.date))
            : formatIncidentDate(incident.date)}
        </h1>
        <p className="text-small text-muted-foreground">
          {active ? formatIncidentDate(incident.date) + time : incidentMeta(incident)}
        </p>
      </div>
      <Button asChild variant="outline" size="lg">
        <Link to="/incidents/$incidentId/edit" params={{ incidentId: String(incident.id) }}>
          <Pencil aria-hidden="true" />
          {content.edit}
        </Link>
      </Button>
    </header>
  );
}

// The steps of the aftercare: progress, then each step with its state, leading to where it is done.
function IncidentSteps({ incident }: { incident: Incident }) {
  return (
    // shrink-0, like the home card: Card clips its overflow, so in the page's column it would
    // otherwise be squeezed on a long page and cut off, instead of the page scrolling.
    <Card className="shrink-0 gap-2">
      <CardHeader>
        <CardTitle>
          <h2 className="text-label">{content.steps.title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <IncidentProgress steps={incident.steps} muted={!isActive(incident)} />
        <ul className="flex flex-col divide-y divide-border/60">
          {incident.steps.map((step) => (
            <li key={step.type}>
              <Link
                to={stepPages[step.type]}
                params={{ incidentId: String(incident.id) }}
                className="flex min-h-tap-min items-center gap-3 rounded-lg py-2 transition-opacity outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-60"
              >
                {step.doneAt ? (
                  <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-primary" />
                ) : (
                  <Circle aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
                )}
                <span className="flex-1 text-body">{content.steps.names[step.type]}</span>
                <span className="text-caption text-muted-foreground">
                  {step.doneAt ? content.steps.done : content.steps.open}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

// The note is health data: it is shown here only, never in the list or on the home card.
function IncidentNote({ note }: { note: string }) {
  return (
    // shrink-0: see IncidentSteps.
    <Card className="shrink-0 gap-2">
      <CardHeader>
        <CardTitle>
          <h2 className="text-label">{content.note}</h2>
        </CardTitle>
        {/* The size on an inner element: cn would take text-caption for a colour. */}
        <CardDescription className="flex items-center gap-1.5">
          <Lock aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="text-caption">{incidentsContent.form.noteHint}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-body whitespace-pre-wrap wrap-break-word">{note}</p>
      </CardContent>
    </Card>
  );
}

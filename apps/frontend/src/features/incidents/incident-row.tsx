import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { formatIncidentDate, incidentMeta } from "./incident-format";
import { IncidentProgress } from "./incident-progress";
import { isActive, type Incident } from "./incident-queries";

// One incident: date, time and day of the aftercare (or when it was closed), progress.
// A closed one is grey. The note is health data and stays on the detail page.
export function IncidentRow({ incident }: { incident: Incident }) {
  const closed = !isActive(incident);

  return (
    <Link
      to="/incidents/$incidentId"
      params={{ incidentId: String(incident.id) }}
      className="flex min-h-tap-min items-center gap-3 rounded-lg py-3 transition-opacity outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-60"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={closed ? "text-label text-muted-foreground" : "text-label"}>
          {formatIncidentDate(incident.date)}
        </span>
        <span className="text-caption text-muted-foreground">{incidentMeta(incident)}</span>
        <IncidentProgress steps={incident.steps} muted={closed} className="mt-2" />
      </div>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

// The same rows on the home card, under "Aktiv" and in the archive.
export function IncidentRows({ incidents }: { incidents: Incident[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border/60">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <IncidentRow incident={incident} />
        </li>
      ))}
    </ul>
  );
}

import { Link } from "@tanstack/react-router";
import { AlertCircleIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { IncidentsCard } from "./incidents-card";
import { isActive, useIncidents } from "./incident-queries";

const content = incidentsContent.list;

// All own incidents: active ones on top, closed ones folded away in the archive.
export function IncidentList() {
  return (
    <>
      <h1 className="text-title">{content.title}</h1>
      <IncidentListBody />
    </>
  );
}

function IncidentListBody() {
  const incidents = useIncidents();

  // Only without data: a failed refetch keeps the list that is already there.
  if (!incidents.data) {
    if (!incidents.isError) return null; // Loading: the list is small, a placeholder would only flicker.
    return (
      <>
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>{content.loadError}</AlertTitle>
          <AlertDescription>{content.loadErrorHint}</AlertDescription>
        </Alert>
        <Button variant="outline" size="lg" onClick={() => void incidents.refetch()}>
          {content.retry}
        </Button>
      </>
    );
  }

  if (incidents.data.length === 0) {
    return (
      <>
        <p className="text-muted-foreground">{content.empty}</p>
        <Button asChild size="lg">
          <Link to="/incidents/new">{incidentsContent.recordButton}</Link>
        </Button>
      </>
    );
  }

  // Already in order from the backend: active first, then newest first.
  const active = incidents.data.filter(isActive);
  const closed = incidents.data.filter((incident) => !isActive(incident));

  return (
    <>
      {active.length > 0 ? (
        <IncidentsCard title={content.active} incidents={active} />
      ) : (
        <p className="text-muted-foreground">{content.noneActive}</p>
      )}
      {closed.length > 0 && (
        <IncidentsCard title={content.archive} incidents={closed} collapsible />
      )}
    </>
  );
}

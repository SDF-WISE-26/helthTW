import { Link } from "@tanstack/react-router";
import { AlertCircleIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { IncidentNotFoundError, useIncident, type Incident } from "./incident-queries";

const content = incidentsContent.detail;

// Loads one incident for the detail and the edit page: nothing while loading, "not found" for a
// missing or someone else's incident, an error with retry otherwise.
export function IncidentLoader({
  incidentId,
  children,
}: {
  incidentId: string;
  children: (incident: Incident) => ReactNode;
}) {
  const incident = useIncident(incidentId);

  // Not found first: the incident is gone (deleted, e.g. on another device), even if the cache
  // still has it. Otherwise data: a failed refetch keeps what is already shown, like the list.
  if (incident.error instanceof IncidentNotFoundError) return <IncidentNotFound />;
  if (incident.data) return children(incident.data);
  if (!incident.isError) return null; // Loading: one request, a placeholder would only flicker.

  return (
    <>
      <Alert variant="destructive">
        <AlertCircleIcon />
        <AlertTitle>{content.loadError}</AlertTitle>
        <AlertDescription>{incidentsContent.list.loadErrorHint}</AlertDescription>
      </Alert>
      <Button variant="outline" size="lg" onClick={() => void incident.refetch()}>
        {incidentsContent.list.retry}
      </Button>
    </>
  );
}

function IncidentNotFound() {
  return (
    <>
      <h1 className="text-title">{content.notFound.title}</h1>
      <p className="text-body text-muted-foreground">{content.notFound.text}</p>
      <Button asChild size="lg" className="self-start">
        <Link to="/incidents">{content.notFound.back}</Link>
      </Button>
    </>
  );
}

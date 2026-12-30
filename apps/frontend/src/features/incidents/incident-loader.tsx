import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/patterns/empty-state";
import { StatusBanner } from "@/components/patterns/status-banner";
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
  if (incident.error instanceof IncidentNotFoundError) {
    return (
      <EmptyState
        title={content.notFound.title}
        description={content.notFound.text}
        action={
          <Button asChild>
            <Link to="/incidents">{content.notFound.back}</Link>
          </Button>
        }
      />
    );
  }
  if (incident.data) return children(incident.data);
  if (!incident.isError) return null; // Loading: one request, a placeholder would only flicker.

  return (
    <StatusBanner
      tone="reach"
      title={content.loadError}
      description={incidentsContent.list.loadErrorHint}
      action={
        <Button variant="link" size="sm" onClick={() => void incident.refetch()}>
          {incidentsContent.list.retry}
        </Button>
      }
    />
  );
}

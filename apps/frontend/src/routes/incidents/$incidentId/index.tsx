import { createFileRoute } from "@tanstack/react-router";

// Placeholder so the list can link here. #141 replaces it with the detail page.
// An index route, not $incidentId.tsx: that would become the layout of /tips.
export const Route = createFileRoute("/incidents/$incidentId/")({
  component: () => <p className="text-muted-foreground">Die Detailansicht folgt mit #141.</p>,
});

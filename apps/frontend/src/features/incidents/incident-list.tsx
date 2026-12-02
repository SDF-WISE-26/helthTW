import { AlertCircleIcon } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { IncidentRows } from "./incident-row";
import { isActive, useIncidents, type Incident } from "./incident-queries";
import { RecordIncidentButton } from "./record-incident-button";

const content = incidentsContent.list;

// All own incidents in two parts to open, like the tips: active ones (open at the start) and the
// archive of closed ones. One part open at a time.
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
        <RecordIncidentButton />
      </>
    );
  }

  // Already in order from the backend: active first, then newest first.
  const active = incidents.data.filter(isActive);
  const closed = incidents.data.filter((incident) => !isActive(incident));

  return (
    <Accordion type="single" collapsible defaultValue="active">
      <IncidentGroup
        value="active"
        title={content.active}
        incidents={active}
        empty={content.noneActive}
      />
      <IncidentGroup
        value="archive"
        title={content.archive}
        incidents={closed}
        empty={content.noneClosed}
      />
    </Accordion>
  );
}

function IncidentGroup({
  value,
  title,
  incidents,
  empty,
}: {
  value: string;
  title: string;
  incidents: Incident[];
  empty: string;
}) {
  return (
    <AccordionItem value={value}>
      <AccordionTrigger className="min-h-tap-min items-center hover:no-underline">
        <span className="flex flex-1 items-baseline justify-between gap-3 pr-2">
          {/* The size sits on a span: cn would drop it next to the trigger's own text size. */}
          <span className="text-label">{title}</span>
          <span className="text-small font-normal text-muted-foreground tabular-nums">
            {incidents.length}
          </span>
        </span>
      </AccordionTrigger>
      {/* The rows are links: no underline, unlike links in running text. */}
      <AccordionContent className="pb-1 [&_a]:no-underline">
        {incidents.length > 0 ? (
          <IncidentRows incidents={incidents} />
        ) : (
          <p className="py-3 text-small text-muted-foreground">{empty}</p>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

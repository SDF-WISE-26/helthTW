import { cn } from "cn";
import { Activity, AlertCircleIcon, Archive, type LucideIcon } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
    <Accordion type="single" collapsible defaultValue="active" className="gap-3">
      <IncidentGroup
        value="active"
        icon={Activity}
        title={content.active}
        incidents={active}
        empty={content.noneActive}
      />
      <IncidentGroup
        value="archive"
        icon={Archive}
        title={content.archive}
        incidents={closed}
        empty={content.noneClosed}
        muted
      />
    </Accordion>
  );
}

// One part of the list: a card whose header opens and closes it. The archive is held back:
// no surface and a grey symbol (its rows turn grey on their own, see IncidentRow).
function IncidentGroup({
  value,
  icon: Icon,
  title,
  incidents,
  empty,
  muted = false,
}: {
  value: string;
  icon: LucideIcon;
  title: string;
  incidents: Incident[];
  empty: string;
  muted?: boolean;
}) {
  return (
    <AccordionItem value={value} className="not-last:border-b-0">
      <Card className={cn("gap-0 py-0", muted && "bg-transparent ring-border")}>
        <AccordionTrigger className="min-h-16 items-center gap-3 rounded-none px-4 py-3 hover:no-underline focus-visible:ring-inset">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full",
              muted ? "bg-muted text-muted-foreground" : "bg-secondary text-secondary-foreground",
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
          </span>
          {/* The size sits on a span: cn would drop it next to the trigger's own text size. */}
          <span className="flex-1 text-label">{title}</span>
          <span className="text-small text-muted-foreground tabular-nums">{incidents.length}</span>
        </AccordionTrigger>
        {/* The rows are links: no underline, unlike links in running text. */}
        <AccordionContent className="border-t px-4 pb-1 [&_a]:no-underline">
          {incidents.length > 0 ? (
            <IncidentRows incidents={incidents} />
          ) : (
            <p className="py-3 text-small text-muted-foreground">{empty}</p>
          )}
        </AccordionContent>
      </Card>
    </AccordionItem>
  );
}

import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/patterns/empty-state";
import { ListRowButton } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { incidentsContent } from "@/content/incidents";
import { formatIncidentDate, incidentMeta } from "@/features/incidents/incident-format";
import { isActive, useIncidents, type Incident } from "@/features/incidents/incident-queries";

const content = incidentsContent.list;

// The day of the aftercare doesn't help to pick an incident, so an active one shows only its time.
function choiceMeta(incident: Incident) {
  if (!isActive(incident)) return incidentMeta(incident);
  return incident.time ? content.time(incident.time) : undefined;
}

type ChatIncidentDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (incidentId: number) => void;
};

// Picks one of the person's own incidents for the next message.
export function ChatIncidentDrawer({ open, onOpenChange, onSelect }: ChatIncidentDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-background">
        <DrawerHeader className="shrink-0 px-5">
          <DrawerTitle className="text-left">Einsatz anhängen</DrawerTitle>
          <DrawerDescription className="text-left">
            Die KI bekommt Datum, Uhrzeit und deine Notiz, damit ihr darüber schreiben könnt.
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <IncidentChoices
            onSelect={(id) => {
              onSelect(id);
              onOpenChange(false);
            }}
          />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

function IncidentChoices({ onSelect }: { onSelect: (incidentId: number) => void }) {
  const incidents = useIncidents();

  if (!incidents.data) {
    if (!incidents.isError) return null;
    return (
      <StatusBanner
        tone="reach"
        title={content.loadError}
        description={content.loadErrorHint}
        action={
          <Button variant="link" size="sm" onClick={() => void incidents.refetch()}>
            {content.retry}
          </Button>
        }
      />
    );
  }

  if (incidents.data.all.length === 0) {
    return (
      <EmptyState
        title={content.empty}
        action={
          <Button asChild variant="outline">
            <Link to="/incidents/new">{incidentsContent.recordButton}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <SectionCard>
      {incidents.data.all.map((incident) => (
        <ListRowButton
          key={incident.id}
          title={formatIncidentDate(incident.date)}
          description={choiceMeta(incident)}
          muted={!isActive(incident)}
          trailing={null}
          onClick={() => onSelect(incident.id)}
        />
      ))}
    </SectionCard>
  );
}

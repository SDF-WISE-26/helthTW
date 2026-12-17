import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { Archive, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ListRowSwitch } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverHeader, PopoverTrigger } from "@/components/ui/popover";
import { incidentsContent } from "@/content/incidents";
import { useDeleteIncident, useUpdateIncident } from "./incident-mutations";
import { isActive, type Incident } from "./incident-queries";

const content = incidentsContent.detail;

// "Abgeschlossen": reversible and without asking. Closed incidents move to the archive.
// incidentId is the one from the URL, so the cache entry is the one the page reads.
export function IncidentClosedSwitch({
  incidentId,
  incident,
}: {
  incidentId: string;
  incident: Incident;
}) {
  const update = useUpdateIncident(incidentId);
  // While saving, the switch already shows the new state. A failed save shows the old one again.
  const closed = update.isPending ? update.variables.closed === true : !isActive(incident);

  return (
    <>
      <SectionCard>
        <ListRowSwitch
          icon={Archive}
          title={content.closed.label}
          description={content.closed.hint}
          checked={closed}
          onCheckedChange={(next) => {
            // Not disabled while saving, that would drop the keyboard focus; one change at a time.
            if (update.isPending) return;
            update.mutate({ closed: next });
          }}
        />
      </SectionCard>
      {update.isError && <StatusBanner tone="reach" title={content.closed.error} />}
    </>
  );
}

// Deleting asks first, on the page: the button opens the question right next to it. The popover
// moves the focus to "Abbrechen", the safe choice, and returns it to the button when it closes.
export function IncidentDelete({ incidentId }: { incidentId: string }) {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const remove = useDeleteIncident(incidentId);
  const [asking, setAsking] = useState(false);

  const confirm = () => {
    // Once deleted, the page is on its way out: a second tap would delete again.
    if (remove.isPending || remove.isSuccess) return;
    // Closed right away, so an error shows on the page below the button.
    setAsking(false);
    remove.mutate(undefined, {
      // Per call, so it is skipped when the person has left the page meanwhile.
      onSuccess: () => {
        toast.success(content.delete.done);
        // Back to where the person came from (list or home), which no longer shows it. Not a new
        // /incidents entry: coming from the list, the first back would land on the list again.
        // A deep link has no history: then to the list, replacing the deleted incident's page.
        if (canGoBack) router.history.back();
        else void navigate({ to: "/incidents", replace: true });
      },
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Popover open={asking} onOpenChange={setAsking}>
        <PopoverTrigger asChild>
          <Button variant="destructive" className="self-start">
            <Trash2 aria-hidden="true" />
            {content.delete.button}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          aria-labelledby="incident-delete-title"
          aria-describedby="incident-delete-text"
          className="gap-3 p-4"
        >
          <PopoverHeader className="gap-1">
            <h2 id="incident-delete-title" className="text-base font-medium">
              {content.delete.title}
            </h2>
            <p id="incident-delete-text" className="text-muted-foreground">
              {content.delete.text}
            </p>
          </PopoverHeader>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setAsking(false)}>
              {content.delete.cancel}
            </Button>
            <Button variant="destructive" onClick={confirm}>
              {content.delete.confirm}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {remove.isError && <StatusBanner tone="reach" title={content.delete.error} />}
    </div>
  );
}

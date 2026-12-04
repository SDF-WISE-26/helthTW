import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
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
    // shrink-0, like the home card: Card clips its overflow, so in the page's column it would
    // otherwise be squeezed on a long page and cut off, instead of the page scrolling.
    <Card className="shrink-0">
      <CardContent>
        <Field orientation="horizontal" className="items-center">
          <FieldContent>
            {/* The size on an inner element: the label's own text-sm would win over text-label. */}
            <FieldLabel htmlFor="incident-closed">
              <span className="text-label">{content.closed.label}</span>
            </FieldLabel>
            <FieldDescription id="incident-closed-hint">{content.closed.hint}</FieldDescription>
          </FieldContent>
          <Switch
            id="incident-closed"
            aria-describedby="incident-closed-hint"
            checked={closed}
            onCheckedChange={(next) => {
              // Not disabled while saving, that would drop the keyboard focus; one change at a time.
              if (update.isPending) return;
              update.mutate({ closed: next }, { onError: () => toast.error(content.closed.error) });
            }}
          />
        </Field>
      </CardContent>
    </Card>
  );
}

// Deleting asks first, on the page: the button opens the question below it.
export function IncidentDelete({ incidentId }: { incidentId: string }) {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const remove = useDeleteIncident(incidentId);
  const [asking, setAsking] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const question = useRef<HTMLDivElement>(null);

  // The button is the last thing on a long page: without this, the question would open below
  // the screen and the tap would seem to do nothing. "nearest" scrolls only as far as needed.
  useEffect(() => {
    if (asking) question.current?.scrollIntoView({ block: "nearest" });
  }, [asking]);

  const cancel = () => {
    setAsking(false);
    // The cancel button disappears, the focus goes back to where the question came from.
    trigger.current?.focus();
  };

  const confirm = () => {
    // Once deleted, the page is on its way out: a second tap would delete again.
    if (remove.isPending || remove.isSuccess) return;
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
      onError: () => toast.error(content.delete.error),
    });
  };

  return (
    <Collapsible open={asking} onOpenChange={setAsking} className="flex flex-col gap-3">
      <CollapsibleTrigger asChild>
        <Button ref={trigger} variant="destructive" size="lg" className="self-start">
          <Trash2 aria-hidden="true" />
          {content.delete.button}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Card ref={question} role="group" aria-labelledby="incident-delete-title">
          <CardHeader>
            <CardTitle>
              <h2 id="incident-delete-title" className="text-label">
                {content.delete.title}
              </h2>
            </CardTitle>
            {/* The size on an inner element: cn would take text-small for a colour. */}
            <CardDescription>
              <span className="text-small">{content.delete.text}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" onClick={cancel}>
              {content.delete.cancel}
            </Button>
            <Button variant="destructive" size="lg" onClick={confirm}>
              {content.delete.confirm}
            </Button>
          </CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
}

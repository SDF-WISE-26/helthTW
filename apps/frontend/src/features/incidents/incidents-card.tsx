import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { incidentsContent } from "@/content/incidents";
import { IncidentRows } from "./incident-row";
import type { Incident } from "./incident-queries";

const content = incidentsContent.list;

type IncidentsCardProps = {
  title: string;
  incidents: Incident[];
  // Rows shown, the count in the header still says how many there are.
  limit?: number;
  footer?: ReactNode;
  // Folded away until tapped, like the archive.
  collapsible?: boolean;
};

// A group of incidents: title, how many, the rows. Home card, "Aktiv" and "Archiv" are all this card.
export function IncidentsCard({
  title,
  incidents,
  limit,
  footer,
  collapsible,
}: IncidentsCardProps) {
  const count = (
    <span className="text-small text-muted-foreground tabular-nums">{incidents.length}</span>
  );
  const rows =
    incidents.length > 0 ? (
      <IncidentRows incidents={incidents.slice(0, limit)} />
    ) : (
      <p className="py-3 text-small text-muted-foreground">{content.noneActive}</p>
    );

  if (collapsible) {
    return (
      <Collapsible>
        <Card className="gap-0 py-0">
          <h2>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="group h-auto min-h-tap-min w-full justify-between rounded-none px-4 py-3 focus-visible:ring-inset aria-expanded:bg-transparent"
              >
                <span className="text-label">{title}</span>
                <span className="flex items-center gap-1.5">
                  {count}
                  <ChevronDown
                    aria-hidden="true"
                    className="text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
                  />
                </span>
              </Button>
            </CollapsibleTrigger>
          </h2>
          <CollapsibleContent>
            <CardContent className="pb-1">{rows}</CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    );
  }

  return (
    <Card className="gap-1">
      <CardHeader>
        <CardTitle>
          <h2 className="text-label">{title}</h2>
        </CardTitle>
        <CardAction>{count}</CardAction>
      </CardHeader>
      <CardContent>{rows}</CardContent>
      {footer && <CardFooter className="p-0">{footer}</CardFooter>}
    </Card>
  );
}

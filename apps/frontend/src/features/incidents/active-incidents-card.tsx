import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { incidentsContent } from "@/content/incidents";
import { IncidentRows } from "./incident-row";
import { isActive, useIncidents } from "./incident-queries";

const content = incidentsContent.list;
// More would push the rest of the home page down, the list has them all.
const shownOnHome = 3;

// Home: the newest active incidents and the way to all of them. Before the first incident it says
// so, the record button sits right below. Hidden while loading and on errors, so the home page
// always works without it.
export function ActiveIncidentsCard() {
  const { data } = useIncidents();
  if (!data) return null;

  const active = data.filter(isActive);
  const none = data.length === 0 ? content.empty : content.noneActive;

  return (
    // shrink-0: Card clips its overflow, so in the home column it would otherwise be squeezed on
    // small screens and cut off rows and the link, instead of the page scrolling.
    <Card className="shrink-0 gap-1">
      <CardHeader>
        <CardTitle>
          <h2 className="text-label">{content.homeTitle}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {active.length > 0 ? (
          <IncidentRows incidents={active.slice(0, shownOnHome)} />
        ) : (
          <p className="py-3 text-small text-muted-foreground">{none}</p>
        )}
      </CardContent>
      {/* No link before the first incident: the list would be empty too. */}
      {data.length > 0 && (
        <CardFooter className="p-0">
          <Link
            to="/incidents"
            className="flex min-h-tap-min flex-1 items-center justify-between px-4 text-small font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
          >
            {content.all(data.length)}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}

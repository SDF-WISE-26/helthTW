import { Link } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { itemLink } from "@/features/info/items/item-link";

const content = incidentsContent.tips;

// Placeholder until #66: links to the whole article "nach-dem-einsatz". Showing only its phase
// "Die ersten Stunden" and checking off the tips step is #66.
export function IncidentTips() {
  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Confirms what "Speichern und weiter" did, the incident exists from here on. */}
      <Alert
        role="status"
        className="items-center rounded-xl border-status-ok/20 bg-status-ok-surface px-3 py-2.5 text-status-ok *:[svg]:translate-y-0"
      >
        <CircleCheck aria-hidden="true" className="size-5" />
        <AlertTitle className="text-label">{content.saved}</AlertTitle>
      </Alert>
      <h1 className="text-title">{content.title}</h1>
      <Button asChild variant="outline" size="lg">
        <Link {...itemLink("nach-dem-einsatz")}>{content.article}</Link>
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link to="/chat">{content.chat}</Link>
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link to="/info">{content.contacts}</Link>
      </Button>
      {/* Replace, so back from home does not return to a finished incident. */}
      <Button asChild size="lg" className="mt-auto w-full">
        <Link to="/" replace>
          {content.done}
        </Link>
      </Button>
    </div>
  );
}

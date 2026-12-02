import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { itemLink } from "@/features/info/items/item-link";

const content = incidentsContent.tips;

// Placeholder until #66: links to the whole article "nach-dem-einsatz". Showing only its phase
// "Die ersten Stunden" and checking off the tips step is #66.
export function IncidentTips() {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  // Back to where the person started, the form entry was replaced on save. A link to home would
  // add a second home entry, so the first back there would do nothing. Without history: home.
  const done = () =>
    canGoBack ? router.history.back() : void navigate({ to: "/", replace: true });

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
      <Button size="lg" className="mt-auto w-full" onClick={done}>
        {content.done}
      </Button>
    </div>
  );
}

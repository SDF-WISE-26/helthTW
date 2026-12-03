import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ChevronRight, CircleCheck } from "lucide-react";
import { useEffect } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { itemLink } from "@/features/info/items/item-link";
import { useCompleteStep } from "./incident-mutations";
import { tipsSource } from "./tips-source";

const content = incidentsContent.tips;

// The immediate tips of one incident: a short list for the first hours and the whole article.
export function IncidentTips({ incidentId }: { incidentId: string }) {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const { mutate: completeStep } = useCompleteStep();

  // Opening the tips of an incident checks off its step "tips read". A second call, e.g. on
  // reload, changes nothing. If it fails, the tips still show and the step stays open.
  useEffect(() => {
    completeStep({ incidentId, type: "tips" });
  }, [incidentId, completeStep]);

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
      <p className="-mt-1 text-body text-muted-foreground">{content.lead}</p>
      <ul className="rounded-xl border bg-card px-4 py-1">
        {content.points.map((point) => (
          <li key={point} className="flex gap-3 py-2.5 text-body not-last:border-b">
            <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-primary" />
            {point}
          </li>
        ))}
      </ul>
      {/* "Fertig" stays in reach. The link opens the whole article in the item view (#147), its
          sections open one at a time there. */}
      <div className="mt-auto flex flex-col gap-2 pt-2">
        <Button asChild variant="outline" size="lg">
          <Link {...itemLink(tipsSource.itemId)}>
            {content.article}
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
        <Button size="lg" className="w-full" onClick={done}>
          {content.done}
        </Button>
      </div>
    </div>
  );
}

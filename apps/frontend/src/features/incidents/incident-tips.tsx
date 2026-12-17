import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { ListRow } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { itemLink } from "@/features/info/items/item-link";
import { useCompleteStep } from "./incident-mutations";

const content = incidentsContent.tips;

// The points in content/incidents.ts summarize this article's section "Die ersten Stunden".
const articleId = "nach-dem-einsatz";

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
    <>
      <PageHeader title={content.title} description={content.lead} />
      <SectionCard>
        {content.points.map((point) => (
          <ListRow key={point} title={point} />
        ))}
      </SectionCard>
      {/* The link opens the whole article in the item view (#147), "Fertig" stays the main action. */}
      <BottomActions>
        <Button asChild variant="outline">
          <Link {...itemLink(articleId)}>
            {content.article}
            <ChevronRight aria-hidden="true" />
          </Link>
        </Button>
        <Button size="lg" onClick={done}>
          {content.done}
        </Button>
      </BottomActions>
    </>
  );
}

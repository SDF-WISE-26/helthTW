import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { useEffect } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { content as info } from "@/features/info/content";
import { articleSection, sectionParagraphs } from "@/features/info/items/article-section";
import { itemLink } from "@/features/info/items/item-link";
import { useCompleteStep } from "./incident-mutations";
import { TipsPager } from "./tips-pager";
import { tipsSource } from "./tips-source";

const content = incidentsContent.tips;

// The tips text, taken from the article so it is reviewed in one place only.
const article = info.items.find((item) => item.id === tipsSource.itemId);
const firstHours =
  article?.kind === "article" ? articleSection(article.body, tipsSource.section) : undefined;
const paragraphs = firstHours ? sectionParagraphs(firstHours) : [];

// The immediate tips of one incident: the first hours as cards, the whole article as a sheet.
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
      {paragraphs.length > 0 && <TipsPager title={tipsSource.section} paragraphs={paragraphs} />}
      {/* "Fertig" stays in reach, nobody has to read every card to leave. */}
      <div className="mt-auto flex flex-col gap-3">
        <Button asChild variant="outline" size="lg">
          <Link {...itemLink(tipsSource.itemId)}>{content.article}</Link>
        </Button>
        <Button size="lg" className="w-full" onClick={done}>
          {content.done}
        </Button>
      </div>
    </div>
  );
}

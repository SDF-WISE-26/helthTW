import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { useEffect } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { content as info } from "@/features/info/content";
import { articleSections } from "@/features/info/items/article-section";
import { itemLink } from "@/features/info/items/item-link";
import { useCompleteStep } from "./incident-mutations";
import { TipsPager } from "./tips-pager";
import { tipsSource } from "./tips-source";

const content = incidentsContent.tips;

// The tips text, taken from the article so it is reviewed in one place only. Each section of the
// article is one part to open, the first ("Die ersten Stunden") is open from the start.
const article = info.items.find((item) => item.id === tipsSource.itemId);
const sections = article?.kind === "article" ? articleSections(article.body) : [];
const longest = sections
  .flatMap((section) => section.paragraphs)
  .reduce((a, b) => (b.length > a.length ? b : a), "");

// The immediate tips of one incident: the article's sections as cards, one section open at a time.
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
      {sections.length > 0 && (
        <Accordion type="single" collapsible defaultValue={sections[0].heading}>
          {sections.map((section) => (
            <AccordionItem key={section.heading} value={section.heading}>
              <AccordionTrigger>{section.heading}</AccordionTrigger>
              <AccordionContent>
                <TipsPager
                  label={section.heading}
                  paragraphs={section.paragraphs}
                  sizer={longest}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
      {/* "Fertig" stays in reach, nobody has to read every card to leave. The link opens the
          whole article in the item view (#147), the place for its source once it has one. */}
      <div className="mt-auto flex flex-col gap-2">
        <Button asChild variant="ghost" size="lg">
          <Link {...itemLink(tipsSource.itemId)}>{content.article}</Link>
        </Button>
        <Button size="lg" className="w-full" onClick={done}>
          {content.done}
        </Button>
      </div>
    </div>
  );
}

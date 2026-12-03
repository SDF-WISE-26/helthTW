import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { BookOpen, MessageCircle, Phone } from "lucide-react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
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
    <>
      {/* Confirms what "Speichern und weiter" did, the incident exists from here on. */}
      <StatusBanner tone="ok" title={content.saved} />
      <PageHeader title={content.title} />
      <SectionCard>
        <ListRowLink {...itemLink("nach-dem-einsatz")} icon={BookOpen} title={content.article} />
        <ListRowLink to="/chat" icon={MessageCircle} title={content.chat} />
        <ListRowLink to="/info" icon={Phone} title={content.contacts} />
      </SectionCard>
      <BottomActions>
        <Button size="lg" onClick={done}>
          {content.done}
        </Button>
      </BottomActions>
    </>
  );
}

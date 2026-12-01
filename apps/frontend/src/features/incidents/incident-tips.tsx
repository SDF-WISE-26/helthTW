import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { itemLink } from "@/features/info/items/item-link";

const content = incidentsContent.tips;

// Placeholder until #66: shows the article's phase "Die ersten Stunden" and marks the tips step done.
export function IncidentTips() {
  return (
    <div className="flex flex-1 flex-col gap-3">
      <h1 className="text-2xl font-bold">{content.title}</h1>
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

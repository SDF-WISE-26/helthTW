import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { incidentsContent } from "@/content/incidents";
import { IncidentsCard } from "./incidents-card";
import { isActive, useIncidents } from "./incident-queries";

const content = incidentsContent.list;
// More would push the rest of the home page down, the list has them all.
const shownOnHome = 3;

// Home: the active incidents and the way to all of them. Hidden while loading, on errors and
// before the first incident, so the home page always works without it.
export function ActiveIncidentsCard() {
  const { data } = useIncidents();
  if (!data || data.length === 0) return null;

  return (
    <IncidentsCard
      title={content.homeTitle}
      incidents={data.filter(isActive)}
      limit={shownOnHome}
      footer={
        <Link
          to="/incidents"
          className="flex min-h-tap-min flex-1 items-center justify-between px-4 text-small font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
        >
          {content.all}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      }
    />
  );
}

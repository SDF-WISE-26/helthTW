import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Progress } from "@/components/ui/progress";
import { incidentsContent } from "@/content/incidents";
import { aftercareDays } from "./incident-day";

const content = incidentsContent.detail.timeline;

// Where a day sits on the bar, in percent: day 1 at the start, the last day at the end.
const at = (day: number) => ((Math.min(day, aftercareDays) - 1) / (aftercareDays - 1)) * 100;

// The aftercare as one bar from day 1 to 30 with its milestones as ticks, the only progress on the
// page. Ticks, not dots: thin enough that today's dot covers one only on that very day. A dot marks
// today at the end of the filled part; "Heute, Tag 6" above it opens today's page. Labels at the
// ends of the bar move inwards by their own width, so they stay inside. Screen readers get
// "Tag 6 von 30" instead.
export function IncidentTimeline({
  incidentId,
  today,
  active,
}: {
  incidentId: string;
  today: number;
  active: boolean;
}) {
  const showToday = active && today <= aftercareDays;
  const place = (day: number) => ({ left: `${at(day)}%`, transform: `translateX(-${at(day)}%)` });
  // "Heute, Tag 6" centred over its dot, only pushed inwards at the ends of the bar.
  const above = (day: number) =>
    at(day) < 10 || at(day) > 90
      ? place(day)
      : { left: `${at(day)}%`, transform: "translateX(-50%)" };

  return (
    <div className="flex flex-col">
      <p className="sr-only">{content.summary(Math.min(today, aftercareDays), aftercareDays)}</p>
      <div className="relative mx-2 h-11">
        {showToday && (
          <Link
            to="/incidents/$incidentId/days/$day"
            params={{ incidentId, day: String(today) }}
            style={above(today)}
            className="absolute top-0 flex h-11 items-center text-sm font-semibold whitespace-nowrap text-primary"
          >
            {content.today(today)}
          </Link>
        )}
      </div>
      <div aria-hidden="true" className="relative mx-2 h-4">
        <Progress
          value={active ? at(today) : 100}
          className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2"
        />
        {content.milestones.map((day) => (
          <span
            key={day}
            style={{ left: `${at(day)}%` }}
            className={cn(
              "absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full",
              !active || day <= today ? "bg-primary" : "bg-muted-foreground",
            )}
          />
        ))}
        {showToday && (
          <span
            style={{ left: `${at(today)}%` }}
            className="absolute top-1/2 size-5 -translate-1/2 rounded-full bg-primary ring-4 ring-primary/30"
          />
        )}
      </div>
      <div aria-hidden="true" className="relative mx-2 mt-1 h-5">
        {content.milestones.map((day) => (
          <span
            key={day}
            style={place(day)}
            className="absolute top-0 text-xs whitespace-nowrap text-muted-foreground"
          >
            {incidentsContent.list.day(day)}
          </span>
        ))}
      </div>
    </div>
  );
}

import { Progress } from "@/components/ui/progress";
import { incidentsContent } from "@/content/incidents";
import { aftercarePhases } from "./incident-day";

const content = incidentsContent.detail;

// Where an active incident stands in the phases of the article: one bar per phase, the current
// one's name stands out. Screen readers get the phase as text instead of the bars.
export function IncidentPhases({ day }: { day: number }) {
  const phases = aftercarePhases(day);
  const current = phases.find((phase) => phase.current);

  return (
    <div>
      <p className="sr-only">{current ? content.phaseNow(current.label) : content.phasesDone}</p>
      <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">
        {phases.map((phase) => (
          <div key={phase.label} className="flex flex-col gap-1.5">
            <Progress value={phase.value} className="h-1.5" />
            {/* Plain strings, not cn: it takes text-caption for a colour and would drop it. */}
            <span
              className={
                phase.current
                  ? "text-caption font-semibold text-foreground"
                  : "text-caption text-muted-foreground"
              }
            >
              {phase.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

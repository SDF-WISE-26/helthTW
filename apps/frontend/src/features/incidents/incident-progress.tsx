import { cn } from "cn";
import { Progress } from "@/components/ui/progress";
import { incidentsContent } from "@/content/incidents";
import { countSteps } from "./incident-format";

// How much of the aftercare is done: a bar and "1 von 3 Schritten". Nothing without steps.
export function IncidentProgress({
  steps,
  className,
}: {
  steps: readonly { doneAt: string | null }[];
  className?: string;
}) {
  const { done, total } = countSteps(steps);
  if (total === 0) return null;

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {/* The text says the same, so screen readers skip the bar. */}
      <Progress aria-hidden="true" value={(done / total) * 100} className="h-1.5 flex-1" />
      <span className="text-caption whitespace-nowrap text-muted-foreground tabular-nums">
        {incidentsContent.list.progress(done, total)}
      </span>
    </div>
  );
}

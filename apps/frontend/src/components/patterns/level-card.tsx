import type { ReactNode } from "react";
import { TrafficLight, type Level } from "./traffic-light";

// How someone is doing, as the main statement of a screen. For feedback use StatusBanner.
export function LevelCard({
  level,
  title,
  description,
}: {
  level: Level | null;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-center gap-5 rounded-xl bg-card p-5 text-card-foreground ring-1 ring-foreground/10">
      <TrafficLight level={level} />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="font-heading text-lg font-semibold text-balance">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  );
}

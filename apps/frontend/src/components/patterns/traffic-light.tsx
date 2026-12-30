import { cn } from "cn";

export type Level = "ok" | "watch" | "reach";

const lamps: { level: Level; cy: number; fill: string }[] = [
  { level: "reach", cy: 24, fill: "var(--lamp-red)" },
  { level: "watch", cy: 60, fill: "var(--lamp-yellow)" },
  { level: "ok", cy: 96, fill: "var(--lamp-green)" },
];

const labels: Record<Level, string> = { ok: "Grün", watch: "Gelb", reach: "Rot" };

// Red, yellow, green from top to bottom, one of them lit. All off while there is no level.
export function TrafficLight({ level, className }: { level: Level | null; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 120"
      role="img"
      aria-label={level ? `Ampel: ${labels[level]}` : "Ampel: aus"}
      className={cn("h-28 shrink-0", className)}
    >
      <rect width="48" height="120" rx="16" fill="var(--lamp-housing)" />
      {lamps.map((lamp) => (
        <circle
          key={lamp.level}
          cx="24"
          cy={lamp.cy}
          r="14"
          fill={lamp.fill}
          fillOpacity={lamp.level === level ? 1 : 0.18}
        />
      ))}
    </svg>
  );
}

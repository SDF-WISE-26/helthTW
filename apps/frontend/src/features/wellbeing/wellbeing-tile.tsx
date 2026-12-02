import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

// Placeholder for the wellbeing score on home (#73): the big tile on top, the score comes later.
// Looks like the featured card in the info area.
export function WellbeingTile() {
  return (
    <Link
      to="/wellbeing"
      className="flex min-h-40 flex-col gap-2 rounded-2xl bg-secondary p-5 text-secondary-foreground transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]"
    >
      <span className="text-caption font-semibold tracking-wide uppercase opacity-80">
        Wellbeing Score
      </span>
      <span className="text-card-title">Hier siehst du bald, wie es dir geht.</span>
      <span className="mt-auto inline-flex items-center gap-1.5 text-label">
        Ansehen
        <ArrowRight aria-hidden="true" className="size-4" />
      </span>
    </Link>
  );
}

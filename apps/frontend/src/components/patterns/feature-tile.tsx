import { createLink } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { Shapes } from "./shapes";

// Tones: deep (the brand colour, white text, same in both themes) and soft (a light tint).
const tones = {
  deep: "bg-topic-1 text-white",
  soft: "bg-secondary text-secondary-foreground",
} as const;

export type FeatureTileTone = keyof typeof tones;

type Props = Omit<ComponentProps<"a">, "title"> & {
  tone?: FeatureTileTone;
  // Small uppercase line above the title, e.g. "Artikel · 5 Min. lesen".
  eyebrow?: ReactNode;
  title: ReactNode;
  // One line under the title, e.g. "1 Artikel · 1 PDF".
  meta?: ReactNode;
  description?: ReactNode;
  // Text of the call to action at the bottom, with an arrow.
  cta?: ReactNode;
  // Shapes in the bottom right corner (a variant number), the text keeps clear of them.
  shapes?: number;
};

function FeatureTileAnchor({
  tone = "soft",
  eyebrow,
  title,
  meta,
  description,
  cta,
  shapes,
  className,
  ...props
}: Props) {
  return (
    <a
      {...props}
      className={cn(
        "relative flex min-h-28 flex-col justify-center gap-1 overflow-hidden rounded-2xl p-5 text-balance transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        tones[tone],
        shapes !== undefined && "pr-32",
        className,
      )}
    >
      {eyebrow && (
        <span className="text-xs font-semibold tracking-wide uppercase opacity-80">{eyebrow}</span>
      )}
      <span className="font-heading text-lg font-medium">{title}</span>
      {meta && <span className="text-sm opacity-85">{meta}</span>}
      {description && <span className="line-clamp-3 text-sm opacity-90">{description}</span>}
      {cta && (
        <span className="mt-1 inline-flex items-center gap-1.5 text-base font-medium">
          {cta}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      )}
      {shapes !== undefined && (
        <Shapes variant={shapes} className="absolute right-0 bottom-0 aspect-[7/6] h-28" />
      )}
    </a>
  );
}

// A highlighted way into something: a topic, the wellbeing score, a featured article.
// A router link: <FeatureTile to="/wellbeing" tone="soft" title="..." cta="Ansehen" />
export const FeatureTile = createLink(FeatureTileAnchor);

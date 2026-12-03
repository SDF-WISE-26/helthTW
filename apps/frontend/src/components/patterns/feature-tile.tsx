import { createLink } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

// Tones: the four topic surfaces (white text, same in both themes) and the soft secondary one.
const tones = {
  moss: "bg-topic-1 text-white",
  teal: "bg-topic-2 text-white",
  ochre: "bg-topic-3 text-white",
  slate: "bg-topic-4 text-white",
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
  // Illustration in the bottom right corner, the text keeps clear of it.
  art?: ReactNode;
};

function FeatureTileAnchor({
  tone = "soft",
  eyebrow,
  title,
  meta,
  description,
  cta,
  art,
  className,
  ...props
}: Props) {
  return (
    <a
      {...props}
      className={cn(
        "relative flex min-h-28 flex-col justify-center gap-1 overflow-hidden rounded-2xl p-5 text-balance transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        tones[tone],
        art && "pr-32",
        className,
      )}
    >
      {eyebrow && (
        <span className="text-xs font-semibold tracking-wide uppercase opacity-80">{eyebrow}</span>
      )}
      <span className="text-lg font-semibold">{title}</span>
      {meta && <span className="text-sm opacity-85">{meta}</span>}
      {description && <span className="line-clamp-3 text-sm opacity-90">{description}</span>}
      {cta && (
        <span className="mt-1 inline-flex items-center gap-1.5 text-base font-medium">
          {cta}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      )}
      {art && (
        <span aria-hidden="true" className="absolute right-0 bottom-0 h-28">
          {art}
        </span>
      )}
    </a>
  );
}

// A highlighted way into something: a topic, the wellbeing score, a featured article.
// A router link: <FeatureTile to="/wellbeing" tone="soft" title="..." cta="Ansehen" />
export const FeatureTile = createLink(FeatureTileAnchor);

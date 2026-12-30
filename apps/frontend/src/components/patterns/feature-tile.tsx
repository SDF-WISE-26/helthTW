import { createLink } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { Shapes } from "./shapes";

type Props = Omit<ComponentProps<"a">, "title"> & {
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
  // Instead of shapes, art on the right that says something, e.g. the wellbeing traffic light.
  art?: ReactNode;
};

function FeatureTileAnchor({
  eyebrow,
  title,
  meta,
  description,
  cta,
  shapes,
  art,
  className,
  ...props
}: Props) {
  return (
    <a
      {...props}
      className={cn(
        "relative flex min-h-28 flex-col justify-center gap-1 overflow-hidden rounded-xl bg-secondary p-5 text-balance text-secondary-foreground transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        shapes !== undefined && "pr-32",
        art && "pr-24",
        className,
      )}
    >
      {eyebrow && (
        <span className="text-xs font-semibold tracking-wide uppercase opacity-80">{eyebrow}</span>
      )}
      <span className="font-heading text-lg font-semibold">{title}</span>
      {meta && <span className="text-sm opacity-85">{meta}</span>}
      {description && <span className="line-clamp-3 text-sm opacity-90">{description}</span>}
      {cta && (
        <span className="mt-1 inline-flex items-center gap-1.5 text-base font-medium">
          {cta}
          <ArrowRight aria-hidden="true" className="size-4" />
        </span>
      )}
      {shapes !== undefined && <Shapes variant={shapes} />}
      {art && <span className="absolute inset-y-0 right-5 flex items-center">{art}</span>}
    </a>
  );
}

// A highlighted way into something: a topic, the wellbeing score, a featured article.
// A router link: <FeatureTile to="/wellbeing" title="..." cta="Ansehen" />
export const FeatureTile = createLink(FeatureTileAnchor);

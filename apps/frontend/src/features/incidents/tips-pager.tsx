import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { ArticleBody } from "@/features/info/items/article-body";

const content = incidentsContent.tips;

// One paragraph per card, so right after an incident there is no long text at once. Cards snap
// when swiped; the arrows do the same for people who can't swipe.
export function TipsPager({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const last = paragraphs.length - 1;

  // Distance between two cards. The last card ends the scroll range, so the range is `last` steps.
  const step = (el: HTMLDivElement) => (el.scrollWidth - el.clientWidth) / last;

  const onScroll = () => {
    const el = scroller.current;
    if (el && last > 0) setCurrent(Math.round(el.scrollLeft / step(el)));
  };

  // Smooth only without reduced motion, via the scroller's CSS.
  const go = (index: number) => {
    const el = scroller.current;
    if (el && last > 0) el.scrollTo({ left: index * step(el) });
  };

  return (
    <section className="flex flex-col gap-3" aria-label={title}>
      <h2 className="text-label text-muted-foreground">{title}</h2>
      <div
        ref={scroller}
        onScroll={onScroll}
        // Focusable so the arrow keys scroll it.
        tabIndex={0}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {paragraphs.map((paragraph, i) => (
          <div
            key={paragraph}
            role="group"
            aria-label={`${i + 1} ${content.of} ${paragraphs.length}`}
            className="w-full shrink-0 snap-start rounded-xl border bg-card p-4 [&_p]:my-0"
          >
            <ArticleBody markdown={paragraph} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label={content.previous}
          disabled={current === 0}
          onClick={() => go(current - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        {/* Where you are, for sighted people. Screen readers get "3 von 7" from the card. */}
        <div className="flex gap-1.5" aria-hidden="true">
          {paragraphs.map((paragraph, i) => (
            <span
              key={paragraph}
              className={`h-2 rounded-full transition-[width] motion-reduce:transition-none ${
                i === current ? "w-5 bg-primary" : "w-2 bg-border"
              }`}
            />
          ))}
        </div>
        <Button
          variant="outline"
          size="icon-lg"
          className="rounded-full"
          aria-label={content.next}
          disabled={current === last}
          onClick={() => go(current + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}

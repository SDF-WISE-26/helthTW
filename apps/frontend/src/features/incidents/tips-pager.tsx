import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { ArticleBody } from "@/features/info/items/article-body";

const content = incidentsContent.tips;

// One paragraph per card, so right after an incident there is no long text at once. Cards snap
// when swiped; the arrows do the same for people who can't swipe. `sizer` is the longest text of
// all pagers on the screen: every card takes its height, so cards look the same in every section.
export function TipsPager({
  label,
  paragraphs,
  sizer,
}: {
  label: string;
  paragraphs: string[];
  sizer?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const last = paragraphs.length - 1;
  const position = (index: number) => `${index + 1} ${content.of} ${paragraphs.length}`;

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
    <div className="flex flex-col gap-3">
      <div
        ref={scroller}
        onScroll={onScroll}
        // Focusable so the arrow keys scroll it.
        tabIndex={0}
        aria-label={label}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {paragraphs.map((paragraph, i) => (
          <div
            key={paragraph}
            role="group"
            aria-label={position(i)}
            className="grid w-full shrink-0 snap-start rounded-xl border bg-card p-4 *:col-start-1 *:row-start-1 [&_p]:my-0"
          >
            <ArticleBody markdown={paragraph} />
            {sizer && (
              <div aria-hidden="true" className="invisible">
                <ArticleBody markdown={sizer} />
              </div>
            )}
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
        <div className="flex flex-col items-center gap-1.5">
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
          {/* "3 von 7", also read out by screen readers when it changes. */}
          <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {position(current)}
          </span>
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
    </div>
  );
}

import { createLink } from "@tanstack/react-router";
import { ArrowRight, type LucideIcon } from "lucide-react";
import { Children, isValidElement, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const surface =
  "flex shrink-0 flex-col overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10";

function CardRows({ rows, empty }: { rows: ReactNode[]; empty?: ReactNode }) {
  if (!rows.length)
    return empty && <p className="px-4 py-3 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-col divide-y divide-border/60">
      {rows.map((row, index) => (
        <li key={isValidElement(row) ? row.key : index}>{row}</li>
      ))}
    </ul>
  );
}

// A white card that holds rows (ListRow, ListRowLink, ...) as a list with lines between them,
// optionally a title on top and a footer link. One row per child, each becomes a list item.
// Without rows it shows `empty`, e.g. "Du hast noch keinen Einsatz festgehalten."
// The same surface as shadcn's Card.
export function SectionCard({
  title,
  empty,
  footer,
  children,
  className,
}: {
  title?: ReactNode;
  empty?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const id = useId();

  return (
    <section aria-labelledby={title ? id : undefined} className={cn(surface, className)}>
      {title && (
        <h2 id={id} className="px-4 pt-4 text-base font-medium">
          {title}
        </h2>
      )}
      <CardRows rows={Children.toArray(children)} empty={empty} />
      {footer}
    </section>
  );
}

// A collapsible list inside an Accordion. The count stays visible when closed.
export function AccordionSectionCard({
  value,
  icon: Icon,
  title,
  unit,
  empty,
  children,
  muted,
}: {
  value: string;
  icon: LucideIcon;
  title: ReactNode;
  unit: (count: number) => string;
  empty: ReactNode;
  children?: ReactNode;
  muted?: boolean;
}) {
  const rows = Children.toArray(children);
  return (
    <AccordionItem
      value={value}
      className={cn(surface, "not-last:border-b-0", muted && "bg-transparent ring-border")}
    >
      <AccordionTrigger className="min-h-14 items-center gap-4 rounded-xl px-4 py-3 text-base hover:no-underline focus-visible:ring-inset aria-expanded:rounded-b-none">
        <Icon
          aria-hidden="true"
          className={cn("size-5 shrink-0", muted ? "text-muted-foreground" : "text-primary")}
        />
        <span className="flex-1">{title}</span>
        <span className="text-sm font-normal text-muted-foreground tabular-nums">
          {rows.length}
          <span className="sr-only"> {unit(rows.length)}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="border-t border-border/60 pb-0 [&_a]:no-underline">
        <CardRows rows={rows} empty={empty} />
      </AccordionContent>
    </AccordionItem>
  );
}

function CardFooterAnchor({ children, className, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={cn(
        "flex min-h-12 items-center justify-between gap-3 border-t border-border/60 px-4 text-sm font-semibold text-primary outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
        className,
      )}
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
    </a>
  );
}

// The way to everything at the bottom of a SectionCard: <CardFooterLink to="/incidents">Alle ansehen</CardFooterLink>
export const CardFooterLink = createLink(CardFooterAnchor);

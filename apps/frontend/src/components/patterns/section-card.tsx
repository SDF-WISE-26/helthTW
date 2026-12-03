import { createLink } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Children, isValidElement, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";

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
  const rows = Children.toArray(children);

  return (
    <section
      aria-labelledby={title ? id : undefined}
      className={cn(
        "flex shrink-0 flex-col overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10",
        className,
      )}
    >
      {title && (
        <h2 id={id} className="px-4 pt-4 text-base font-medium">
          {title}
        </h2>
      )}
      {rows.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border/60">
          {rows.map((row, index) => (
            <li key={isValidElement(row) ? row.key : index}>{row}</li>
          ))}
        </ul>
      ) : (
        empty && <p className="px-4 py-3 text-sm text-muted-foreground">{empty}</p>
      )}
      {footer}
    </section>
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

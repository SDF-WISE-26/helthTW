import type { ReactNode } from "react";
import { BalanceShape } from "./shapes";

// A screen or list with nothing in it yet: what is missing and what to do. Inside a card, use
// SectionCard's `empty` instead.
export function EmptyState({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <BalanceShape />
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-semibold text-balance">{title}</h2>
        {description && <p className="text-balance text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

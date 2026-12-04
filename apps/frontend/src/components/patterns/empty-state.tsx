import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

// A screen or list with nothing in it yet: what is missing and what to do. Inside a card, use
// SectionCard's `empty` instead.
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  // Above the title. A placeholder until the AI avatar takes this place.
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      {Icon && (
        <span
          aria-hidden="true"
          className="flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
        >
          <Icon className="size-7" />
        </span>
      )}
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-semibold text-balance">{title}</h2>
        {description && <p className="text-balance text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

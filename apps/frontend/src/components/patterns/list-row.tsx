import { createLink } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";
import { Initials } from "./initials";

type RowContent = {
  icon?: LucideIcon;
  // Instead of an icon, e.g. for a person or organisation: "DB".
  initials?: string;
  title: ReactNode;
  description?: ReactNode;
  // Small line under the description, e.g. a date or "0 von 1 Schritt".
  meta?: ReactNode;
  // Right side. Links and buttons show a chevron unless this is given, null shows nothing.
  trailing?: ReactNode;
  // Greyed out, e.g. archived entries.
  muted?: boolean;
};

const base = "flex w-full min-h-14 items-center gap-4 px-4 py-3 text-left";
const interactive =
  "outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:bg-muted";

function RowBody({ icon: Icon, initials, title, description, meta, muted }: RowContent) {
  return (
    <>
      {Icon && (
        <Icon
          aria-hidden="true"
          className={cn("size-5 shrink-0", muted ? "text-muted-foreground" : "text-primary")}
        />
      )}
      {!Icon && initials && <Initials text={initials} muted={muted} />}
      <span
        className={cn("flex min-w-0 flex-1 flex-col gap-0.5", muted && "text-muted-foreground")}
      >
        <span className="text-base font-medium">{title}</span>
        {description && <span className="text-sm text-muted-foreground">{description}</span>}
        {meta && <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>}
      </span>
    </>
  );
}

const chevron = (
  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
);

// One entry of a list, usually inside a SectionCard: icon, title, details, something on the right.
export function ListRow({
  icon,
  initials,
  title,
  description,
  meta,
  trailing,
  muted,
  className,
  ...props
}: RowContent & Omit<ComponentProps<"div">, "title">) {
  const content = { icon, initials, title, description, meta, muted };
  return (
    <div {...props} className={cn(base, className)}>
      <RowBody {...content} />
      {trailing}
    </div>
  );
}

function ListRowAnchor({
  icon,
  initials,
  title,
  description,
  meta,
  trailing,
  muted,
  className,
  ...props
}: RowContent & Omit<ComponentProps<"a">, "title">) {
  const content = { icon, initials, title, description, meta, muted };
  return (
    <a {...props} className={cn(base, interactive, className)}>
      <RowBody {...content} />
      {trailing === undefined ? chevron : trailing}
    </a>
  );
}

// A row that navigates: <ListRowLink to="/chat" icon={MessageCircle} title="Chat" />
export const ListRowLink = createLink(ListRowAnchor);

// A row that does something on the spot, e.g. opens a drawer.
export function ListRowButton({
  icon,
  initials,
  title,
  description,
  meta,
  trailing,
  muted,
  className,
  type = "button",
  ...props
}: RowContent & Omit<ComponentProps<"button">, "title">) {
  const content = { icon, initials, title, description, meta, muted };
  return (
    <button {...props} type={type} className={cn(base, interactive, className)}>
      <RowBody {...content} />
      {trailing === undefined ? chevron : trailing}
    </button>
  );
}

// The whole row is the switch, including the label and the visual indicator.
export function ListRowSwitch({
  checked,
  onCheckedChange,
  ...content
}: Omit<RowContent, "trailing" | "muted"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <ListRowButton
      {...content}
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      trailing={
        <span
          aria-hidden="true"
          className={cn(
            "h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors",
            checked ? "bg-primary" : "bg-input",
          )}
        >
          <span
            className={cn(
              "block size-6 rounded-full bg-primary-foreground motion-safe:transition-transform",
              checked && "translate-x-5",
            )}
          />
        </span>
      }
    />
  );
}

import type { LucideIcon } from "lucide-react";
import { cn } from "cn";

// The round mark in front of a row or above an empty state: an icon or a person's initials.
export function IconBubble({
  icon: Icon,
  initials,
  muted = false,
  size = "default",
}: {
  icon?: LucideIcon;
  initials?: string;
  muted?: boolean;
  size?: "default" | "lg";
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full",
        size === "lg" ? "size-14" : "size-10",
        muted ? "bg-muted text-muted-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {Icon ? (
        <Icon className={size === "lg" ? "size-7" : "size-5"} />
      ) : (
        <span className="text-sm font-semibold">{initials}</span>
      )}
    </span>
  );
}

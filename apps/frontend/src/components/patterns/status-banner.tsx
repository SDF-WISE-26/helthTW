import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";

// ok: something worked. watch: worth knowing. reach: something failed or needs action now.
const tones: Record<"ok" | "watch" | "reach", { className: string; icon: LucideIcon }> = {
  ok: { className: "text-status-ok", icon: CircleCheck },
  watch: { className: "text-status-watch", icon: Info },
  reach: { className: "text-status-reach", icon: CircleAlert },
};

// Feedback inside the page, e.g. "Einsatz gespeichert" or a failed load. Read out by screen readers.
export function StatusBanner({
  tone = "ok",
  title,
  description,
  action,
}: {
  tone?: keyof typeof tones;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const { className, icon: Icon } = tones[tone];

  return (
    <div
      role={tone === "reach" ? "alert" : "status"}
      className="flex shrink-0 items-start gap-3 rounded-xl bg-card px-4 py-3 text-card-foreground"
    >
      <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", className)} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-base font-medium">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {action && <div className="flex flex-wrap items-center gap-x-4">{action}</div>}
      </div>
    </div>
  );
}

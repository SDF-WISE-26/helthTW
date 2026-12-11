import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";

// ok: something worked. watch: worth knowing. reach: something failed or needs action now.
const tones: Record<"ok" | "watch" | "reach", { className: string; icon: LucideIcon }> = {
  ok: { className: "bg-status-ok-surface text-status-ok", icon: CircleCheck },
  watch: { className: "bg-status-watch-surface text-status-watch", icon: Info },
  reach: { className: "bg-status-reach-surface text-status-reach", icon: CircleAlert },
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
      className={cn("flex shrink-0 items-start gap-3 rounded-xl px-4 py-3", className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-base font-medium">{title}</p>
        {description && <p className="text-sm">{description}</p>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

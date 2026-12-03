import { CircleCheckIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

// shadcn's sonner without next-themes: the colours are our CSS variables,
// so the toasts follow the "dark" class on <html> (features/settings/theme.ts).
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      icons={{ success: <CircleCheckIcon className="size-4 text-status-ok" /> }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };

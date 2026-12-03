import { createContext, use, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "cn";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const SelectedValue = createContext<string | undefined>(undefined);

// One answer out of a few, as cards to tap: <ChoiceGroup value onValueChange><ChoiceCard .../></ChoiceGroup>
export function ChoiceGroup({ value, className, ...props }: ComponentProps<typeof RadioGroup>) {
  return (
    <SelectedValue value={value ?? undefined}>
      <RadioGroup value={value} className={cn("gap-2", className)} {...props} />
    </SelectedValue>
  );
}

// `children` only show while the card is selected, e.g. a follow-up select.
export function ChoiceCard({
  value,
  label,
  description,
  invalid = false,
  children,
}: {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  invalid?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const selected = use(SelectedValue) === value;

  return (
    <div
      className={cn(
        "rounded-xl border bg-card transition-colors",
        selected ? "border-primary bg-secondary text-secondary-foreground" : "border-border",
        invalid && "border-destructive",
      )}
    >
      <label htmlFor={id} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3">
        <RadioGroupItem value={value} id={id} aria-invalid={invalid || undefined} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span>{label}</span>
          {description && <span className="text-sm text-muted-foreground">{description}</span>}
        </span>
      </label>
      {selected && children && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

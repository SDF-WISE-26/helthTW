import type { ComponentProps } from "react";
import { professionValues, type Profession } from "@helthtw/shared/accounts";
import { cn } from "cn";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { accountContent } from "@/content/account";

type Props = Omit<ComponentProps<typeof SelectTrigger>, "value"> & {
  value: Profession | null;
  onValueChange: (profession: Profession | null) => void;
};

export function ProfessionSelect({ value, onValueChange, disabled, className, ...props }: Props) {
  const content = accountContent.profession;

  return (
    <Select
      value={value ?? ""}
      onValueChange={(selection) =>
        onValueChange(professionValues.find((profession) => profession === selection) ?? null)
      }
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={content.label}
        {...props}
        className={cn("w-full text-base data-[size=default]:h-12", className)}
      >
        <SelectValue placeholder={content.placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          value="none"
          className="min-h-11 py-2 text-base leading-6"
          aria-label={content.emptyLabel}
        >
          {content.emptyLabel}
        </SelectItem>
        {professionValues.map((profession) => (
          <SelectItem
            key={profession}
            value={profession}
            className="min-h-11 py-2 text-base leading-6"
          >
            {content.options[profession]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

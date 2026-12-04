import { format, parse } from "date-fns";
import { de as dateFnsDe } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";
import { de } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const toDate = (value: string) => parse(value, "yyyy-MM-dd", new Date());
const toIsoDate = (date: Date) => format(date, "yyyy-MM-dd");

type Props = {
  id: string;
  // The label's id: the button's name is label plus date, a native label alone would hide the date.
  labelId: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
};

// Date only, as YYYY-MM-DD on the device. Future days are disabled, an incident has happened.
export function IncidentDatePicker({ id, labelId, value, onChange, invalid, describedBy }: Props) {
  const [open, setOpen] = useState(false);
  const selected = value ? toDate(value) : undefined;
  // Set on open, not on render, so renders stay pure and a form left open past midnight still allows today.
  const [today, setToday] = useState(() => new Date());

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setToday(new Date());
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-invalid={invalid}
          aria-labelledby={`${labelId} ${id}-value`}
          aria-describedby={describedBy}
          // A field, not an action: looks like the Input below it (left-aligned, card, regular).
          className="justify-start bg-card px-4 font-normal"
        >
          <CalendarIcon className="text-muted-foreground" />
          <span id={`${id}-value`}>
            {selected ? format(selected, "PPP", { locale: dateFnsDe }) : null}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          // Days 40px instead of 28px, easier to hit on a phone. Seven columns still fit 360px.
          className="[--cell-size:--spacing(10)]"
          mode="single"
          locale={de}
          today={today}
          selected={selected}
          defaultMonth={selected}
          endMonth={today}
          disabled={{ after: today }}
          required
          // Keyboard users land on the selected day and can move with the arrow keys.
          autoFocus
          onSelect={(date) => {
            onChange(toIsoDate(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

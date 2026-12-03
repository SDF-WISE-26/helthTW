import { Controller, type UseFormReturn } from "react-hook-form";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { incidentsContent } from "@/content/incidents";
import { IncidentDatePicker } from "./incident-date-picker";
import { OptionalMark } from "./optional-mark";
import type { RecordIncidentInput, RecordIncidentOutput } from "./record-incident-form";

const content = incidentsContent.form;

type Props = {
  form: UseFormReturn<RecordIncidentInput, unknown, RecordIncidentOutput>;
  // Called when the person picks a date.
  onDatePick?: () => void;
  className?: string;
};

// Date and an optional time of an incident: when recording one at another time, and when editing.
export function IncidentDateTimeFields({ form, onDatePick, className }: Props) {
  const { control, register, formState } = form;
  const { errors } = formState;

  return (
    <FieldGroup className={className}>
      <Controller
        name="date"
        control={control}
        // The future-time check spans date and time but shows under time:
        // after a failed submit, a new date re-checks the time too.
        rules={{ deps: ["time"] }}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel id="incident-date-label" htmlFor="incident-date">
              {content.date}
            </FieldLabel>
            <IncidentDatePicker
              id="incident-date"
              labelId="incident-date-label"
              value={field.value}
              onChange={(date) => {
                onDatePick?.();
                field.onChange(date);
              }}
              invalid={fieldState.invalid}
              describedBy={fieldState.invalid ? "incident-date-error" : undefined}
            />
            <FieldError id="incident-date-error" errors={[fieldState.error]} />
          </Field>
        )}
      />
      <Field data-invalid={Boolean(errors.time)}>
        <FieldLabel htmlFor="incident-time" className="w-full justify-between">
          {content.time}
          <OptionalMark />
        </FieldLabel>
        <Input
          id="incident-time"
          type="time"
          // The browser's own picker (clock icon), on phones the system's time wheel.
          className="h-tap-min appearance-none rounded-xl bg-card px-3 text-body md:text-body"
          aria-invalid={Boolean(errors.time)}
          aria-describedby={errors.time ? "incident-time-error" : undefined}
          // Enter in a time field would submit the form. Saving is only the button, never by accident.
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          {...register("time")}
        />
        <FieldError id="incident-time-error" errors={[errors.time]} />
      </Field>
    </FieldGroup>
  );
}

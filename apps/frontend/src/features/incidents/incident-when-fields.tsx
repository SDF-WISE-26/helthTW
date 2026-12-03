import { useRef } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { incidentsContent } from "@/content/incidents";
import { IncidentDatePicker } from "./incident-date-picker";
import { OptionalMark } from "./optional-mark";
import {
  localToday,
  type RecordIncidentInput,
  type RecordIncidentOutput,
} from "./record-incident-form";

const content = incidentsContent.form;

const whenOptions = [
  { value: "now", label: content.whenNow },
  { value: "other", label: content.whenOther },
] as const;

type Props = {
  form: UseFormReturn<RecordIncidentInput, unknown, RecordIncidentOutput>;
};

// "Wann war der Einsatz?": "Gerade eben" or another date and an optional time.
export function IncidentWhenFields({ form }: Props) {
  const { control, register, clearErrors, setValue, formState } = form;
  const { errors } = formState;
  const when = useWatch({ control, name: "when" });
  // Set once the person picks a date. Not dirtyFields: that compares with the default from
  // mount time, so after midnight a picked date could count as untouched and be overwritten.
  const datePicked = useRef(false);

  // Date and time start fresh on every switch: no errors from before, and a date the person did
  // not pick is today as of now, the form may have been open past midnight.
  const changeWhen = (value: string, onChange: (value: string) => void) => {
    clearErrors(["date", "time"]);
    if (value === "other" && !datePicked.current) setValue("date", localToday());
    onChange(value);
  };

  return (
    <FieldSet>
      <FieldLegend className="text-base font-medium">{content.when}</FieldLegend>
      <Controller
        name="when"
        control={control}
        render={({ field }) => (
          <ChoiceGroup
            name={field.name}
            value={field.value}
            onValueChange={(value) => changeWhen(value, field.onChange)}
          >
            {whenOptions.map((option) => (
              <ChoiceCard key={option.value} value={option.value} label={option.label} />
            ))}
          </ChoiceGroup>
        )}
      />
      {when === "other" && (
        <FieldGroup className="border-l-2 pl-4">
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
                    datePicked.current = true;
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
              className="appearance-none"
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
      )}
    </FieldSet>
  );
}

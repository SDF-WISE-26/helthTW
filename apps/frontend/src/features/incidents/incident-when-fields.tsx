import { useRef } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { incidentsContent } from "@/content/incidents";
import { IncidentDateTimeFields } from "./incident-date-time-fields";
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
  const { control, clearErrors, setValue } = form;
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
      <FieldLegend>{content.when}</FieldLegend>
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
        <IncidentDateTimeFields
          form={form}
          onDatePick={() => (datePicked.current = true)}
          className="border-l-2 pl-4"
        />
      )}
    </FieldSet>
  );
}

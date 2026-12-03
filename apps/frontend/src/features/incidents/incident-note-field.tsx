import { noteMaxLength } from "@helthtw/shared/incidents";
import { Lock } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { incidentsContent } from "@/content/incidents";
import { OptionalMark } from "./optional-mark";
import type { RecordIncidentInput, RecordIncidentOutput } from "./record-incident-form";

const content = incidentsContent.form;

// The optional note of an incident, when recording and when editing. Only its owner sees it.
export function IncidentNoteField({
  form,
}: {
  form: UseFormReturn<RecordIncidentInput, unknown, RecordIncidentOutput>;
}) {
  const { register, formState } = form;
  const { errors } = formState;

  return (
    <Field data-invalid={Boolean(errors.note)}>
      <FieldLabel htmlFor="incident-note" className="w-full justify-between text-label">
        {content.note}
        <OptionalMark />
      </FieldLabel>
      <FieldDescription id="incident-note-hint" className="flex items-center gap-1.5 text-small">
        <Lock aria-hidden="true" className="size-3.5 shrink-0" />
        {content.noteHint}
      </FieldDescription>
      <Textarea
        id="incident-note"
        placeholder={content.notePlaceholder}
        className="min-h-28 rounded-xl bg-card px-3 text-body md:text-body"
        maxLength={noteMaxLength}
        aria-invalid={Boolean(errors.note)}
        aria-describedby={
          errors.note ? "incident-note-hint incident-note-error" : "incident-note-hint"
        }
        {...register("note")}
      />
      <FieldError id="incident-note-error" errors={[errors.note]} />
    </Field>
  );
}

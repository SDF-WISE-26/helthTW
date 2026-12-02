import { zodResolver } from "@hookform/resolvers/zod";
import { noteMaxLength, type CreateIncident } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Lock, NotebookPen } from "lucide-react";
import { useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { api } from "@/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { incidentsContent } from "@/content/incidents";
import { IncidentDatePicker } from "./incident-date-picker";
import {
  localToday,
  recordIncidentSchema,
  toIncident,
  type RecordIncidentInput,
  type RecordIncidentOutput,
} from "./record-incident-form";

const content = incidentsContent.form;

// Right of a label, so a warmly worded question still reads as optional at a glance.
function OptionalMark() {
  return (
    <span className="shrink-0 text-small font-normal text-muted-foreground">
      {content.optional}
    </span>
  );
}

const whenOptions = [
  { value: "now", label: content.whenNow },
  { value: "other", label: content.whenOther },
] as const;

export function RecordIncident() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { control, register, handleSubmit, setError, clearErrors, setValue, formState } = useForm<
    RecordIncidentInput,
    unknown,
    RecordIncidentOutput
  >({
    resolver: zodResolver(recordIncidentSchema),
    defaultValues: { when: "now", date: localToday(), time: "", note: "" },
  });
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

  // TODO (#159): Show offline that saving does not work right now.
  const save = useMutation({
    // Offline it fails at once instead of pausing until the network is back:
    // the person sees the error and keeps the input, nothing is sent behind their back.
    networkMode: "always",
    mutationFn: async (incident: CreateIncident) => {
      const res = await api.api.v1.incidents.$post({ json: incident });
      if (!res.ok) throw new Error(`Saving the incident failed: ${res.status}`);
      return res.json();
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["incidents"] }),
  });

  const submit = handleSubmit(
    async (values, event) => {
      // A half-typed time ("14:--") reads as "" in the browser, so ask the input itself.
      const form = event?.target as HTMLFormElement | undefined;
      const timeInput = form?.elements.namedItem("time") as HTMLInputElement | null | undefined;
      if (timeInput?.validity.badInput) {
        save.reset();
        setError("time", { message: content.invalidTime }, { shouldFocus: true });
        return;
      }
      // Awaited, so isSubmitting holds the button disabled for the whole request: no double save.
      await save
        .mutateAsync(toIncident(values), {
          // Per call, so it is skipped when the person has left the form meanwhile.
          onSuccess: (created) =>
            // Replace, so back skips the form and cannot save the incident twice.
            void navigate({
              to: "/incidents/$incidentId/tips",
              params: { incidentId: String(created.id) },
              replace: true,
            }),
        })
        .catch(() => {}); // Shown through save.isError.
    },
    // An old save error does not belong next to new field errors.
    () => save.reset(),
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-8">
      <header className="flex flex-col items-center gap-3 pt-2 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <NotebookPen aria-hidden="true" className="size-7" />
        </div>
        <h1 className="text-title">{content.title}</h1>
        <p className="text-body text-balance text-muted-foreground">
          {content.intro.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
      </header>

      <FieldGroup className="gap-8">
        <FieldSet>
          <FieldLegend className="text-label">{content.when}</FieldLegend>
          <Controller
            name="when"
            control={control}
            render={({ field }) => (
              <RadioGroup
                name={field.name}
                value={field.value}
                onValueChange={(value) => changeWhen(value, field.onChange)}
              >
                {whenOptions.map((option) => (
                  <FieldLabel
                    key={option.value}
                    htmlFor={`incident-when-${option.value}`}
                    className="bg-card has-[>[data-slot=field]]:rounded-xl"
                  >
                    <Field orientation="horizontal" className="min-h-tap-min items-center px-3">
                      <RadioGroupItem value={option.value} id={`incident-when-${option.value}`} />
                      <FieldContent>
                        <FieldTitle className="text-body font-normal">{option.label}</FieldTitle>
                      </FieldContent>
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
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
          )}
        </FieldSet>

        <Field data-invalid={Boolean(errors.note)}>
          <FieldLabel htmlFor="incident-note" className="w-full justify-between text-label">
            {content.note}
            <OptionalMark />
          </FieldLabel>
          <FieldDescription
            id="incident-note-hint"
            className="flex items-center gap-1.5 text-small"
          >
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
      </FieldGroup>

      {save.isError && (
        <Alert variant="destructive">
          <AlertDescription>{content.saveError}</AlertDescription>
        </Alert>
      )}
      {/* Pinned to the bottom, full width, like onboarding. */}
      <Button
        type="submit"
        size="lg"
        className="mt-auto w-full"
        disabled={formState.isSubmitting || save.isSuccess}
      >
        {content.submit}
      </Button>
    </form>
  );
}

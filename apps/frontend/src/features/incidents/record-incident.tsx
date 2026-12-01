import { zodResolver } from "@hookform/resolvers/zod";
import { noteMaxLength } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Controller, useForm } from "react-hook-form";
import { api } from "@/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { incidentsContent } from "@/content/incidents";
import { IncidentDatePicker } from "./incident-date-picker";
import {
  localToday,
  recordIncidentSchema,
  type RecordIncidentInput,
  type RecordIncidentOutput,
} from "./record-incident-form";

const content = incidentsContent.form;

export function RecordIncident() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { control, register, handleSubmit, setError, formState } = useForm<
    RecordIncidentInput,
    unknown,
    RecordIncidentOutput
  >({
    resolver: zodResolver(recordIncidentSchema),
    defaultValues: { date: localToday(), time: "", note: "" },
  });
  const { errors } = formState;

  // TODO: Queue the incident on the device when offline and sync it later, instead of failing.
  const save = useMutation({
    mutationFn: async (incident: RecordIncidentOutput) => {
      const res = await api.api.v1.incidents.$post({ json: incident });
      if (!res.ok) throw new Error(`Saving the incident failed: ${res.status}`);
      return res.json();
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["incidents"] }),
  });

  const submit = handleSubmit(
    async (incident, event) => {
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
        .mutateAsync(incident, {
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
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-6">
      <h1 className="text-2xl font-bold">{content.title}</h1>
      <FieldGroup>
        <Controller
          name="date"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel id="incident-date-label" htmlFor="incident-date">
                {content.date}
              </FieldLabel>
              <IncidentDatePicker
                id="incident-date"
                labelId="incident-date-label"
                value={field.value}
                onChange={field.onChange}
                invalid={fieldState.invalid}
                describedBy={fieldState.invalid ? "incident-date-error" : undefined}
              />
              <FieldError id="incident-date-error" errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={Boolean(errors.time)}>
          <FieldLabel htmlFor="incident-time">{content.time}</FieldLabel>
          <Input
            id="incident-time"
            type="time"
            aria-invalid={Boolean(errors.time)}
            aria-describedby={errors.time ? "incident-time-error" : undefined}
            {...register("time")}
          />
          <FieldError id="incident-time-error" errors={[errors.time]} />
        </Field>
        <Field data-invalid={Boolean(errors.note)}>
          <FieldLabel htmlFor="incident-note">{content.note}</FieldLabel>
          <Textarea
            id="incident-note"
            placeholder={content.notePlaceholder}
            maxLength={noteMaxLength}
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? "incident-note-error" : undefined}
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

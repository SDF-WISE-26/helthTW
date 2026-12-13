import { zodResolver } from "@hookform/resolvers/zod";
import type { CreateIncident } from "@helthtw/shared/incidents";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { NotebookPen } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { api } from "@/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { incidentsContent } from "@/content/incidents";
import { IncidentNoteField } from "./incident-note-field";
import { IncidentWhenFields } from "./incident-when-fields";
import { incidentsKey } from "./incident-queries";
import {
  localToday,
  recordIncidentSchema,
  timeInputIncomplete,
  toIncident,
  type RecordIncidentInput,
  type RecordIncidentOutput,
} from "./record-incident-form";

const content = incidentsContent.form;

export function RecordIncident() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useForm<RecordIncidentInput, unknown, RecordIncidentOutput>({
    resolver: zodResolver(recordIncidentSchema),
    defaultValues: { when: "now", date: localToday(), time: "", note: "" },
  });
  const { handleSubmit, setError, formState } = form;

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
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: incidentsKey }),
  });

  const submit = handleSubmit(
    async (values, event) => {
      if (timeInputIncomplete(event)) {
        save.reset();
        setError("time", { message: content.invalidTime }, { shouldFocus: true });
        return;
      }
      // Awaited, so isSubmitting holds the button disabled for the whole request: no double save.
      await save
        .mutateAsync(toIncident(values), {
          // Per call, so it is skipped when the person has left the form meanwhile.
          onSuccess: (created) => {
            // Confirms the save, the incident exists from here on.
            toast.success(content.saved);
            // Replace, so back skips the form and cannot save the incident twice.
            void navigate({
              to: "/incidents/$incidentId/tips",
              params: { incidentId: String(created.id) },
              replace: true,
            });
          },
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
        <IncidentWhenFields form={form} />
        <IncidentNoteField form={form} />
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

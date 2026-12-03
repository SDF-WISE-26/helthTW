import { zodResolver } from "@hookform/resolvers/zod";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { incidentsContent } from "@/content/incidents";
import { IncidentDateTimeFields } from "./incident-date-time-fields";
import { IncidentLoader } from "./incident-loader";
import { useUpdateIncident } from "./incident-mutations";
import { IncidentNoteField } from "./incident-note-field";
import type { Incident } from "./incident-queries";
import {
  recordIncidentSchema,
  timeInputIncomplete,
  toIncident,
  type RecordIncidentInput,
  type RecordIncidentOutput,
} from "./record-incident-form";

const content = incidentsContent.edit;

// Date, time and note of an incident, on a page of their own.
export function EditIncident({ incidentId }: { incidentId: string }) {
  return (
    <IncidentLoader incidentId={incidentId}>
      {(incident) => <EditIncidentForm incidentId={incidentId} incident={incident} />}
    </IncidentLoader>
  );
}

// incidentId is the one from the URL, so the saved incident lands in the cache entry the detail
// page reads.
function EditIncidentForm({ incidentId, incident }: { incidentId: string; incident: Incident }) {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  const update = useUpdateIncident(incidentId);
  const form = useForm<RecordIncidentInput, unknown, RecordIncidentOutput>({
    resolver: zodResolver(recordIncidentSchema),
    // Editing is recording at another time without the choice: the same fields and checks.
    // "when" stays "other" and has no field.
    defaultValues: {
      when: "other",
      date: incident.date,
      time: incident.time ?? "",
      note: incident.note ?? "",
    },
  });
  const { handleSubmit, setError, formState } = form;

  const submit = handleSubmit(
    async (values, event) => {
      if (timeInputIncomplete(event)) {
        update.reset();
        setError("time", { message: incidentsContent.form.invalidTime }, { shouldFocus: true });
        return;
      }
      // Awaited, so isSubmitting holds the button disabled for the whole request: no double save.
      await update
        .mutateAsync(toIncident(values), {
          // Per call, so it is skipped when the person has left the form meanwhile.
          onSuccess: () => {
            toast.success(content.saved);
            // Back to the detail page the form was opened from. A deep link has no history:
            // then to the detail page, replacing the form, so back does not return to it.
            if (canGoBack) router.history.back();
            else
              void navigate({
                to: "/incidents/$incidentId",
                params: { incidentId },
                replace: true,
              });
          },
        })
        .catch(() => {}); // Shown through update.isError.
    },
    // An old save error does not belong next to new field errors.
    () => update.reset(),
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-8">
      <h1 className="text-title">{content.title}</h1>
      <FieldGroup className="gap-8">
        <IncidentDateTimeFields form={form} />
        <IncidentNoteField form={form} />
      </FieldGroup>
      {update.isError && (
        <Alert variant="destructive">
          <AlertDescription>{incidentsContent.form.saveError}</AlertDescription>
        </Alert>
      )}
      {/* Pinned to the bottom, full width, like recording. */}
      <Button
        type="submit"
        size="lg"
        className="mt-auto w-full"
        disabled={formState.isSubmitting || update.isSuccess}
      >
        {content.submit}
      </Button>
    </form>
  );
}

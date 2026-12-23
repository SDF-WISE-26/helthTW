import { useId, useState, type ReactNode } from "react";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { completeOnboarding } from "@/features/onboarding/onboarding-navigation";
import { connectPasskey, createPasskey, type ConnectResult } from "./passkey";

type Dialog = Exclude<ConnectResult, { kind: "signed-in" }> | null;
// `retry` repeats the step that failed.
type Message = { tone: "ok" | "reach"; title: string; description?: string; retry?: () => void };

// Uses an existing passkey to sign in, otherwise offers to create one for this account.
// `trigger` renders what starts it: a row in the settings, a button in the onboarding.
export function ConnectPasskey({
  trigger,
}: {
  trigger: (props: { onClick: () => void; disabled: boolean }) => ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [understood, setUnderstood] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const checkboxId = useId();

  async function run(step: () => Promise<void>) {
    setPending(true);
    setMessage(null);
    try {
      await step();
    } catch {
      setDialog(null);
      setMessage({
        tone: "reach",
        title: "Verbinden hat nicht geklappt.",
        retry: () => void run(step),
      });
    } finally {
      setPending(false);
    }
  }

  async function handle(result: ConnectResult) {
    if (result.kind === "signed-in") {
      if (!result.switched) {
        setDialog(null);
        setMessage({ tone: "ok", title: "Dieses Gerät ist schon verbunden." });
        return;
      }
      // The device now belongs to an account that already went through onboarding.
      completeOnboarding();
      location.assign("/");
      return;
    }
    setUnderstood(false);
    setDialog(result);
  }

  const create = () =>
    run(async () => {
      setDialog(null);
      if (await createPasskey()) {
        setMessage({
          tone: "ok",
          title: "Passkey eingerichtet.",
          description: "Damit kannst du dich auf anderen Geräten anmelden.",
        });
      }
    });

  return (
    <>
      {trigger({
        onClick: () => void run(async () => handle(await connectPasskey())),
        disabled: pending,
      })}
      {message && (
        <StatusBanner
          tone={message.tone}
          title={message.title}
          description={message.description}
          action={
            message.retry && (
              <Button variant="outline" size="sm" onClick={message.retry}>
                Erneut versuchen
              </Button>
            )
          }
        />
      )}

      <AlertDialog open={dialog?.kind === "no-passkey"} onOpenChange={() => setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Kein Passkey gefunden</AlertDialogTitle>
            <AlertDialogDescription>
              Neuen Passkey für deinen Account anlegen? Damit kannst du dich später auf anderen
              Geräten anmelden.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={create}>Anlegen</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={dialog?.kind === "confirm"} onOpenChange={() => setDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Daten auf diesem Gerät löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Wenn du dich mit dem Passkey anmeldest, werden deine Daten auf diesem Gerät (Vorfälle,
              Chats, Fragebögen) unwiderruflich gelöscht.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field orientation="horizontal">
            <Checkbox
              id={checkboxId}
              checked={understood}
              onCheckedChange={(checked) => setUnderstood(checked === true)}
            />
            <FieldLabel htmlFor={checkboxId}>
              Ich verstehe, dass das nicht rückgängig gemacht werden kann.
            </FieldLabel>
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={!understood || pending}
              onClick={(e) => {
                // keep the dialog open until the sign-in is done
                e.preventDefault();
                if (dialog?.kind === "confirm") {
                  const { confirm } = dialog;
                  void run(async () => handle(await confirm()));
                }
              }}
            >
              Löschen und anmelden
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

import { useState, type ComponentProps } from "react";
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
import { Button } from "@/components/ui/button";
import { completeOnboarding } from "@/features/onboarding/onboarding-navigation";
import { connectPasskey, createPasskey, type ConnectResult } from "./passkey";

type Dialog = Exclude<ConnectResult, { kind: "signed-in" }> | null;

// Uses an existing passkey to sign in, otherwise offers to create one for this account.
export function ConnectPasskey({
  label = "Mit Passkey verbinden",
  variant = "outline",
}: {
  label?: string;
  variant?: ComponentProps<typeof Button>["variant"];
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [understood, setUnderstood] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function run(step: () => Promise<void>) {
    setPending(true);
    setMessage(null);
    try {
      await step();
    } catch {
      setDialog(null);
      setMessage({ error: true, text: "Das hat nicht geklappt. Bitte versuche es erneut." });
    } finally {
      setPending(false);
    }
  }

  async function handle(result: ConnectResult) {
    if (result.kind !== "signed-in") {
      setUnderstood(false);
      setDialog(result);
      return;
    }
    // The device now belongs to an account that already went through onboarding.
    completeOnboarding();
    location.assign("/");
  }

  const create = () =>
    run(async () => {
      setDialog(null);
      if (await createPasskey()) setMessage({ error: false, text: "Passkey eingerichtet." });
    });

  return (
    <section className="flex flex-col gap-2">
      <Button
        variant={variant}
        disabled={pending}
        onClick={() => run(async () => handle(await connectPasskey()))}
      >
        {label}
      </Button>
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={message.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
        >
          {message.text}
        </p>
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
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            Ich verstehe, dass das nicht rückgängig gemacht werden kann.
          </label>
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
    </section>
  );
}

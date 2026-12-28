// TODO: Remove this temporary Android/iOS push test after #122 is verified.
// Also remove its Settings entry and the temporary POST /test route in push.routes.ts.
import { Bell } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/api";
import { ListRowButton } from "@/components/patterns/list-row";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { InstallGuide } from "@/features/install/install-guide";
import { useInstallStatus } from "@/features/install/use-install-status";
import { isPushSupported, registerPushSubscription } from "./push-subscriptions";

export function PushTestTemporary() {
  const { platform, isInstalled } = useInstallStatus();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "watch" | "reach"; title: string }>();
  const pending = useRef(false);

  async function activate() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      // Only this deliberate test click requests permission, never app startup.
      const permission =
        Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;
      if (permission !== "granted") {
        setFeedback({
          tone: "watch",
          title:
            permission === "denied"
              ? "Erlaube Benachrichtigungen in den Browser- oder Geräteeinstellungen und versuche es erneut."
              : "Keine Erlaubnis erteilt. Du kannst es erneut versuchen.",
        });
        return;
      }
      await registerPushSubscription();
      setReady(true);
    } catch {
      setFeedback({
        tone: "reach",
        title: "Aktivierung fehlgeschlagen. Prüfe deine Verbindung und versuche es erneut.",
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function send() {
    if (pending.current || !ready) return;
    pending.current = true;
    setBusy(true);
    setFeedback(undefined);
    try {
      if (Notification.permission !== "granted") {
        setReady(false);
        throw new Error("Permission required");
      }
      const response = await api.api.v1["push-subscriptions"].test.$post();
      if (!response.ok || (await response.json()).accepted < 1) throw new Error("Test push failed");
      setFeedback({
        tone: "ok",
        title: "Testnachricht gesendet. Prüfe die Benachrichtigungen deines Geräts.",
      });
    } catch {
      setFeedback({
        tone: "reach",
        title:
          "Testnachricht nicht gesendet. Aktiviere Push bei Bedarf erneut und versuche es noch einmal.",
      });
      setReady(false);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <ListRowButton icon={Bell} title="Push-Benachrichtigungen testen" />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="px-5 text-left">
          <DrawerTitle>Push-Benachrichtigungen testen</DrawerTitle>
          <DrawerDescription>Temporärer Test für Android und iOS.</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          {platform === "ios" && !isInstalled ? (
            <>
              <p className="text-base">
                Füge helthTW zum Home-Bildschirm hinzu und öffne die App dort.
              </p>
              <InstallGuide />
            </>
          ) : !isPushSupported() ? (
            <StatusBanner
              tone="watch"
              title="Push ist hier nicht verfügbar. Nutze einen aktuellen Browser und eine sichere Verbindung."
            />
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy || ready} onClick={activate}>
                {ready ? "Push aktiviert – Gerät gespeichert" : "1. Push aktivieren"}
              </Button>
              <Button type="button" disabled={busy || !ready} onClick={send}>
                {busy ? "Bitte warten …" : "2. Testnachricht senden"}
              </Button>
              {feedback && <StatusBanner {...feedback} />}
            </>
          )}
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button type="button" variant="outline">
              Schließen
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

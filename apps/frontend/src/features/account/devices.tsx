import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { ListRow, ListRowButton } from "@/components/patterns/list-row";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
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
import { ConnectPasskey } from "./connect-passkey";
import { deviceName, devicesQuery, removeDevice } from "./passkey";

const date = (iso: string) => new Date(iso).toLocaleDateString("de-DE");
const isPhone = (userAgent: string | null) => /iPhone|iPad|Android/.test(userAgent ?? "");

// Connected devices and the way to connect more, in the settings.
export function Devices() {
  const devices = useQuery(devicesQuery);
  const queryClient = useQueryClient();
  const [toRemove, setToRemove] = useState<{ id: string; name: string } | null>(null);
  const removal = useMutation({
    mutationFn: removeDevice,
    onSuccess: async () => {
      setToRemove(null);
      await queryClient.invalidateQueries(devicesQuery);
    },
  });

  return (
    <Section title="Deine Geräte">
      {devices.isError && (
        <StatusBanner
          tone="reach"
          title="Geräte konnten nicht geladen werden."
          action={
            <Button variant="outline" size="sm" onClick={() => void devices.refetch()}>
              Erneut versuchen
            </Button>
          }
        />
      )}
      <SectionCard>
        {devices.data?.map((device) => (
          <ListRow
            key={device.id}
            icon={isPhone(device.userAgent) ? Smartphone : Monitor}
            title={deviceName(device.userAgent)}
            description={device.current ? "Dieses Gerät" : undefined}
            meta={`Verbunden am ${date(device.createdAt)} · zuletzt aktiv ${date(device.lastUsedAt)}`}
            trailing={
              !device.current && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    removal.reset();
                    setToRemove({ id: device.id, name: deviceName(device.userAgent) });
                  }}
                >
                  Entfernen
                </Button>
              )
            }
          />
        ))}
        <ConnectPasskey
          trigger={(props) => (
            <ListRowButton
              {...props}
              icon={KeyRound}
              title="Mit Passkey verbinden"
              description="Nimm deine Daten auf ein anderes Gerät mit."
            />
          )}
        />
      </SectionCard>

      <AlertDialog open={!!toRemove} onOpenChange={() => setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{toRemove?.name} entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              Das Gerät wird abgemeldet. Mit deinem Passkey kannst du es später wieder verbinden.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {removal.isError && (
            <StatusBanner
              tone="reach"
              title="Entfernen hat nicht geklappt."
              description="Bitte versuche es noch einmal."
            />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removal.isPending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={removal.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (toRemove) removal.mutate(toRemove.id);
              }}
            >
              Entfernen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}

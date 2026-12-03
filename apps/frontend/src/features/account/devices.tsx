import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
import { deviceName, devicesQuery, removeDevice } from "./passkey";

const date = (iso: string) => new Date(iso).toLocaleDateString("de-DE");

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
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">Verbundene Geräte</h2>
      {devices.isError && (
        <p role="alert" className="text-sm text-destructive">
          Geräte konnten nicht geladen werden.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {devices.data?.map((device) => (
          <li key={device.id} className="flex items-center justify-between gap-4">
            <div className="text-sm">
              <p className="font-medium">
                {deviceName(device.userAgent)}
                {device.current && <span className="text-muted-foreground"> · Dieses Gerät</span>}
              </p>
              <p className="text-muted-foreground">
                Verbunden am {date(device.createdAt)} · zuletzt aktiv {date(device.lastUsedAt)}
              </p>
            </div>
            {!device.current && (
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
            )}
          </li>
        ))}
      </ul>

      <AlertDialog open={!!toRemove} onOpenChange={() => setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{toRemove?.name} entfernen?</AlertDialogTitle>
            <AlertDialogDescription>
              Das Gerät wird abgemeldet. Mit deinem Passkey kannst du es später wieder verbinden.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {removal.isError && (
            <p role="alert" className="text-sm text-destructive">
              Entfernen hat nicht geklappt. Bitte versuche es erneut.
            </p>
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
    </section>
  );
}

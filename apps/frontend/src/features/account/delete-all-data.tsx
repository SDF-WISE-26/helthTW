import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { deleteAllData } from "./account";
import { devicesQuery } from "./passkey";

export function DeleteAllData() {
  const [error, setError] = useState(false);
  const others = (useQuery(devicesQuery).data?.length ?? 1) - 1;

  async function onClick() {
    const warning =
      others > 0
        ? `Alle deine Daten werden endgültig gelöscht, auch auf ${others === 1 ? "deinem anderen Gerät" : `deinen ${others} anderen Geräten`}. Fortfahren?`
        : "Alle deine Daten werden endgültig gelöscht. Fortfahren?";
    if (!confirm(warning)) return;
    setError(false);
    try {
      await deleteAllData();
    } catch {
      setError(true);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button variant="destructive" onClick={onClick}>
        Alle Daten löschen
      </Button>
      {error && (
        <StatusBanner
          tone="reach"
          title="Löschen hat nicht geklappt."
          description="Bitte später noch einmal versuchen."
        />
      )}
    </div>
  );
}

import { useState } from "react";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { deleteAllData } from "./account";

export function DeleteAllData() {
  const [error, setError] = useState(false);

  async function onClick() {
    if (!confirm("Alle deine Daten werden endgültig gelöscht. Fortfahren?")) return;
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

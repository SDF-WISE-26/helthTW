import { useState } from "react";
import { Button } from "@/components/ui/button";
import { installContent as content } from "@/content/install";
import { requestInstallation, type InstallOutcome } from "./install-status";

type Props = {
  canInstall: boolean;
};

export function AndroidGuide({ canInstall }: Props) {
  const [isInstalling, setIsInstalling] = useState(false);
  const [outcome, setOutcome] = useState<InstallOutcome | "error" | null>(null);

  async function installApp() {
    setIsInstalling(true);
    setOutcome(null);

    try {
      setOutcome(await requestInstallation());
    } catch {
      setOutcome("error");
    } finally {
      setIsInstalling(false);
    }
  }

  return (
    <>
      <p>{content.android.description}</p>
      {(canInstall || isInstalling) && (
        <Button
          type="button"
          className="min-h-12 w-full text-base"
          disabled={isInstalling}
          onClick={() => void installApp()}
        >
          {isInstalling ? content.actions.installing : content.actions.install}
        </Button>
      )}
      {!canInstall && !isInstalling && outcome !== "accepted" && (
        <p>{content.android.manualInstall}</p>
      )}
      {outcome === "accepted" && <p role="status">{content.android.accepted}</p>}
      {outcome === "dismissed" && <p role="status">{content.android.dismissed}</p>}
      {outcome === "error" && <p role="alert">{content.android.error}</p>}
    </>
  );
}

import { Smartphone, X } from "lucide-react";
import { useState } from "react";
import { ListRowButton } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { installContent as content } from "@/content/install";
import { InstallDrawer } from "./install-drawer";
import { useInstallStatus } from "./use-install-status";

const STORAGE_KEY = "helthtw:install-card-dismissed";

type InstallHintProps = {
  iosOnly?: boolean;
  dismissible?: boolean;
};

function getIsDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function InstallHint({ iosOnly = false, dismissible = false }: InstallHintProps) {
  const { platform, canShowInstallHint } = useInstallStatus();
  const [isDismissed, setIsDismissed] = useState(getIsDismissed);

  function dismissHint() {
    setIsDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, "true");
    } catch {
      // Storage blocked: the hint still hides for this visit.
    }
  }

  if (!canShowInstallHint || (iosOnly && platform !== "ios") || (dismissible && isDismissed)) {
    return null;
  }

  return (
    <aside className="shrink-0">
      <SectionCard>
        <div className="flex items-center">
          <InstallDrawer>
            <ListRowButton
              icon={Smartphone}
              title={content.actions.install}
              description={content.card.description}
              trailing={dismissible ? null : undefined}
              className="min-w-0 flex-1"
            />
          </InstallDrawer>
          {dismissible && (
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              aria-label={content.card.dismissLabel}
              onClick={dismissHint}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </SectionCard>
    </aside>
  );
}

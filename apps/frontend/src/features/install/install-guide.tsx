import { useEffect } from "react";
import { installContent as content } from "@/content/install";
import { AndroidGuide } from "./android-guide";
import { IosGuide } from "./ios-guide";
import { refreshInstallStatus } from "./install-status";
import { useInstallStatus } from "./use-install-status";

export function InstallGuide() {
  const { platform, isInstalled, canInstall } = useInstallStatus();

  useEffect(() => {
    void refreshInstallStatus();
  }, []);

  if (isInstalled) return <p>{content.alreadyInstalled}</p>;

  return (
    <div className="space-y-5 text-base leading-relaxed">
      {platform === "android" && <AndroidGuide canInstall={canInstall} />}
      {platform === "ios" && <IosGuide />}
      {platform === "other" && <p>{content.unsupportedPlatform}</p>}
    </div>
  );
}

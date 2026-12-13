import { useSyncExternalStore } from "react";
import {
  getCanInstall,
  getCanShowInstallHint,
  getInstallPlatform,
  getIsInstalled,
  subscribeToInstallStatus,
} from "./install-status";

export function useInstallStatus() {
  const isInstalled = useSyncExternalStore(subscribeToInstallStatus, getIsInstalled);
  const canInstall = useSyncExternalStore(subscribeToInstallStatus, getCanInstall);
  const canShowInstallHint = useSyncExternalStore(subscribeToInstallStatus, getCanShowInstallHint);

  return { platform: getInstallPlatform(), isInstalled, canInstall, canShowInstallHint };
}

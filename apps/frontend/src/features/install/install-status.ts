export type InstallPlatform = "android" | "ios" | "other";
export type InstallOutcome = "accepted" | "dismissed";

type InstallPromptEvent = Event & {
  prompt: () => Promise<{ outcome: InstallOutcome }>;
};

type InstalledRelatedApp = { platform: string; url?: string };
type InstallNavigator = Navigator & {
  getInstalledRelatedApps?: () => Promise<InstalledRelatedApp[]>;
};

const STANDALONE_QUERY = "(display-mode: standalone)";
// Only remember installs until reload, saved flags could outlive an uninstall.
let installedInThisPage = false;
let installedRelatedApp = false;
let hasInstallOffer = false;
let installPrompt: InstallPromptEvent | null = null;
let checkId = 0;
const subscribers = new Set<() => void>();

export function getInstallPlatform(): InstallPlatform {
  const { userAgent, maxTouchPoints } = navigator;

  if (/android/i.test(userAgent)) return "android";

  const isIOSDevice = /ipad|iphone|ipod/i.test(userAgent);
  // iPadOS can report a Mac user agent, touch support may help identify it.
  const isIPadInDesktopMode = /macintosh/i.test(userAgent) && maxTouchPoints > 1;

  if (isIOSDevice || isIPadInDesktopMode) return "ios";

  return "other";
}

export function getIsInstalled(): boolean {
  // Check app mode, including Safari's standalone flag.
  return (
    installedInThisPage ||
    installedRelatedApp ||
    window.matchMedia(STANDALONE_QUERY).matches ||
    ("standalone" in navigator && navigator.standalone === true)
  );
}

export function getCanInstall(): boolean {
  return installPrompt !== null && !getIsInstalled();
}

export function getCanShowInstallHint(): boolean {
  const platform = getInstallPlatform();
  if (platform === "other") return false;

  // On Android, an unknown installation status must not trigger a promotion.
  // Keep the offer after consuming its prompt so cancellation doesn't close the drawer.
  return !getIsInstalled() && (platform !== "android" || hasInstallOffer);
}

function notifySubscribers() {
  subscribers.forEach((onChange) => onChange());
}

export function subscribeToInstallStatus(onChange: () => void) {
  subscribers.add(onChange);

  // React calls this cleanup when the subscription ends.
  return () => {
    subscribers.delete(onChange);
  };
}

export async function refreshInstallStatus() {
  const query = (navigator as InstallNavigator).getInstalledRelatedApps;
  const manifestUrl = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href;
  if (getInstallPlatform() !== "android" || !query || !manifestUrl) return;

  const currentCheck = ++checkId;
  try {
    const apps = await query.call(navigator);
    if (currentCheck !== checkId) return;

    installedRelatedApp = apps.some((app) => app.platform === "webapp" && app.url === manifestUrl);
    // A fresh query supersedes appinstalled, which can precede WebAPK creation.
    installedInThisPage = false;
    if (installedRelatedApp) {
      hasInstallOffer = false;
      installPrompt = null;
    }
    notifySubscribers();
  } catch {
    // Standalone mode and the native install offer still work without this API.
  }
}

// Capture the prompt at app startup, before any installation drawer is opened.
export function startInstallStatus() {
  const displayMode = window.matchMedia(STANDALONE_QUERY);

  function onResume() {
    void refreshInstallStatus();
  }

  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) void refreshInstallStatus();
  }

  function onVisibilityChange() {
    if (document.visibilityState === "visible") void refreshInstallStatus();
  }

  function onBeforeInstallPrompt(event: Event) {
    if (getInstallPlatform() !== "android") return;

    event.preventDefault();
    checkId++;
    installedInThisPage = false;
    installedRelatedApp = false;
    hasInstallOffer = true;
    installPrompt = event as InstallPromptEvent;
    notifySubscribers();
  }

  function onInstalled() {
    checkId++;
    installedInThisPage = true;
    hasInstallOffer = false;
    installPrompt = null;
    notifySubscribers();
  }

  displayMode.addEventListener("change", notifySubscribers);
  window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  window.addEventListener("appinstalled", onInstalled);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("focus", onResume);
  document.addEventListener("visibilitychange", onVisibilityChange);
  void refreshInstallStatus();

  return () => {
    checkId++;
    displayMode.removeEventListener("change", notifySubscribers);
    window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.removeEventListener("appinstalled", onInstalled);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("focus", onResume);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

export async function requestInstallation(): Promise<InstallOutcome | null> {
  if (!installPrompt || getIsInstalled()) return null;

  const prompt = installPrompt;
  // Each browser prompt can only be used once, including when it is dismissed.
  installPrompt = null;
  notifySubscribers();

  const { outcome } = await prompt.prompt();
  return outcome;
}

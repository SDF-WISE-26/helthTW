import { api } from "../../api";

let pending: Promise<void> | undefined;
let pendingSync: Promise<void> | undefined;

export function isPushSupported() {
  // The dev server has no service worker (decision 0018).
  return (
    !import.meta.env.DEV &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// Features call this after the user's activation action and permission request.
export function registerPushSubscription(): Promise<void> {
  pending ??= saveSubscription(true).finally(() => {
    pending = undefined;
  });
  return pending;
}

// Automatic synchronization never creates, replaces or removes a browser subscription.
export function syncPushSubscription(): Promise<void> {
  pendingSync ??= saveSubscription(false).finally(() => {
    pendingSync = undefined;
  });
  return pendingSync;
}

async function getApplicationServerKey() {
  const config = await api.api.v1["push-subscriptions"].config.$get();
  if (!config.ok) throw new Error(`Loading push configuration failed: ${config.status}`);
  const { publicKey } = await config.json();
  const base64 = publicKey.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

async function saveSubscription(allowCreation: boolean) {
  if (!isPushSupported()) throw new Error("Push notifications are not supported");
  if (Notification.permission !== "granted") {
    throw new Error("Notification permission is required");
  }

  const preparedKey = allowCreation ? await getApplicationServerKey() : undefined;
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription && !allowCreation) return;
  const applicationServerKey = preparedKey ?? (await getApplicationServerKey());
  if (Notification.permission !== "granted") {
    throw new Error("Notification permission is required");
  }

  const previousKey = subscription?.options.applicationServerKey;
  if (
    subscription &&
    previousKey &&
    (previousKey.byteLength !== applicationServerKey.byteLength ||
      new Uint8Array(previousKey).some((value, index) => value !== applicationServerKey[index]))
  ) {
    if (!allowCreation) return;
    // A rotated server key cannot send to the old subscription.
    if (!(await subscription.unsubscribe())) throw new Error("Could not replace push subscription");
    subscription = null;
  }
  if (!subscription) {
    if (Notification.permission !== "granted") {
      throw new Error("Notification permission is required");
    }
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const { keys } = subscription.toJSON();
  if (!keys?.p256dh || !keys.auth) throw new Error("Push subscription keys are missing");
  const response = await api.api.v1["push-subscriptions"].$put({
    json: {
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime,
      keys: { p256dh: keys.p256dh, auth: keys.auth },
    },
  });
  if (!response.ok) throw new Error(`Saving push subscription failed: ${response.status}`);
}

export function startPushSubscriptionSync() {
  let stopped = false;
  const sync = () => {
    if (!stopped && isPushSupported() && Notification.permission === "granted") {
      // Startup stays usable offline; reconnecting retries existing subscriptions only.
      void syncPushSubscription().catch(() => {});
    }
  };
  const onOnline = () => {
    // Let an old request finish before retrying with the restored connection.
    void Promise.resolve(pendingSync)
      .catch(() => {})
      .then(sync);
  };
  sync();
  window.addEventListener("online", onOnline);
  return () => {
    stopped = true;
    window.removeEventListener("online", onOnline);
  };
}

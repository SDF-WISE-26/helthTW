import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

const requests = vi.hoisted(() => ({ config: vi.fn(), save: vi.fn() }));
vi.mock("../../api", () => ({
  api: {
    api: {
      v1: { "push-subscriptions": { config: { $get: requests.config }, $put: requests.save } },
    },
  },
}));

const publicKeyBytes = Uint8Array.from([
  4,
  ...Array.from({ length: 64 }, (_, index) => 255 - index),
]);
const publicKey = btoa(String.fromCharCode(...publicKeyBytes))
  .replace(/\+/g, "-")
  .replace(/\//g, "_")
  .replace(/=/g, "");

const makeSubscription = (endpoint = "https://fcm.googleapis.com/push/test") => ({
  endpoint,
  expirationTime: null,
  options: { userVisibleOnly: true, applicationServerKey: publicKeyBytes.slice().buffer },
  getKey: vi.fn(),
  toJSON: vi.fn(() => ({
    endpoint,
    expirationTime: null,
    keys: { p256dh: "browser-public-key", auth: "browser-auth-secret" },
  })),
  unsubscribe: vi.fn(async () => true),
});
const makeNotification = () => ({
  permission: "granted" as NotificationPermission,
  requestPermission: vi.fn(),
});
const makeBrowser = (notifications: ReturnType<typeof makeNotification>) =>
  Object.assign(new EventTarget(), {
    isSecureContext: true,
    PushManager: {},
    Notification: notifications,
  });
const makeWorker = () => ({
  pushManager: {
    getSubscription: vi.fn<() => Promise<PushSubscription | null>>().mockResolvedValue(null),
    subscribe: vi.fn<() => Promise<PushSubscription>>(),
  },
});

let notifications: ReturnType<typeof makeNotification>;
let browser: ReturnType<typeof makeBrowser>;
let worker: ReturnType<typeof makeWorker>;
let subscription: ReturnType<typeof makeSubscription>;
let push: typeof import("./push-subscriptions");
let stopSync: (() => void) | undefined;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("DEV", false);
  requests.config.mockReset().mockImplementation(async () => Response.json({ publicKey }));
  requests.save.mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
  notifications = makeNotification();
  browser = makeBrowser(notifications);
  worker = makeWorker();
  subscription = makeSubscription();
  worker.pushManager.subscribe.mockResolvedValue(subscription);
  vi.stubGlobal("window", browser);
  vi.stubGlobal("Notification", notifications);
  vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve(worker) } });
  push = await import("./push-subscriptions");
});

afterEach(() => {
  stopSync?.();
  stopSync = undefined;
  expect(notifications.requestPermission).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("registerPushSubscription", () => {
  it("subscribes with the server's decoded VAPID key and saves the browser subscription", async () => {
    await push.registerPushSubscription();

    expect(worker.pushManager.subscribe).toHaveBeenCalledExactlyOnceWith({
      userVisibleOnly: true,
      applicationServerKey: publicKeyBytes,
    });
    expect(requests.save).toHaveBeenCalledExactlyOnceWith({ json: subscription.toJSON() });
  });

  it.each(["default", "denied"] as const)(
    "does not request permission or contact the backend when permission is %s",
    async (permission) => {
      notifications.permission = permission;

      await expect(push.registerPushSubscription()).rejects.toThrow("permission is required");

      expect(requests.config).not.toHaveBeenCalled();
      expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
      expect(requests.save).not.toHaveBeenCalled();
    },
  );

  it.each(["insecure", "no-worker", "no-push", "no-notifications", "dev"])(
    "rejects unsupported environment %s without backend or browser changes",
    async (environment) => {
      if (environment === "insecure") browser.isSecureContext = false;
      if (environment === "no-worker") vi.stubGlobal("navigator", {});
      if (environment === "no-push") Reflect.deleteProperty(browser, "PushManager");
      if (environment === "no-notifications") Reflect.deleteProperty(browser, "Notification");
      if (environment === "dev") vi.stubEnv("DEV", true);

      expect(push.isPushSupported()).toBe(false);
      await expect(push.registerPushSubscription()).rejects.toThrow("not supported");
      expect(requests.config).not.toHaveBeenCalled();
      expect(requests.save).not.toHaveBeenCalled();
      expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    },
  );

  it("reuses an existing subscription and saves it for the current session", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);

    await push.registerPushSubscription();

    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
    expect(requests.save).toHaveBeenCalledExactlyOnceWith({ json: subscription.toJSON() });
  });

  it("replaces a subscription after the server's VAPID key changes", async () => {
    const old = makeSubscription("https://fcm.googleapis.com/push/old");
    const oldKey = publicKeyBytes.slice();
    oldKey[1] = 0;
    old.options.applicationServerKey = oldKey.buffer;
    worker.pushManager.getSubscription.mockResolvedValue(old);

    await push.registerPushSubscription();

    expect(old.unsubscribe).toHaveBeenCalledOnce();
    expect(worker.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(requests.save).toHaveBeenCalledExactlyOnceWith({ json: subscription.toJSON() });
  });

  it("does not subscribe or overwrite the backend when replacement fails", async () => {
    const oldKey = publicKeyBytes.slice();
    oldKey[1] = 0;
    subscription.options.applicationServerKey = oldKey.buffer;
    subscription.unsubscribe.mockResolvedValue(false);
    worker.pushManager.getSubscription.mockResolvedValue(subscription);

    await expect(push.registerPushSubscription()).rejects.toThrow("Could not replace");

    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(requests.save).not.toHaveBeenCalled();
  });

  it("stops before subscribing when the backend has no push configuration", async () => {
    requests.config.mockResolvedValueOnce(new Response(null, { status: 503 }));

    await expect(push.registerPushSubscription()).rejects.toThrow("configuration failed: 503");

    expect(worker.pushManager.getSubscription).not.toHaveBeenCalled();
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(requests.save).not.toHaveBeenCalled();
  });

  it("does not subscribe if permission is revoked while loading configuration", async () => {
    requests.config.mockImplementationOnce(async () => {
      notifications.permission = "denied";
      return Response.json({ publicKey });
    });

    await expect(push.registerPushSubscription()).rejects.toThrow("permission is required");

    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(requests.save).not.toHaveBeenCalled();
  });

  it("propagates provider failures and allows a later retry", async () => {
    worker.pushManager.subscribe.mockRejectedValueOnce(new Error("Push service unavailable"));

    await expect(push.registerPushSubscription()).rejects.toThrow("Push service unavailable");
    expect(requests.save).not.toHaveBeenCalled();
    await expect(push.registerPushSubscription()).resolves.toBeUndefined();
    expect(requests.save).toHaveBeenCalledOnce();
  });

  it("keeps a browser subscription after a failed save so the next attempt can retry", async () => {
    worker.pushManager.getSubscription.mockResolvedValueOnce(null).mockResolvedValue(subscription);
    requests.save.mockResolvedValueOnce(new Response(null, { status: 500 }));

    await expect(push.registerPushSubscription()).rejects.toThrow("subscription failed: 500");
    await push.registerPushSubscription();

    expect(worker.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
    expect(requests.save).toHaveBeenCalledTimes(2);
  });

  it("does not send a browser subscription with missing keys to the backend", async () => {
    subscription.toJSON.mockReturnValue({
      ...subscription.toJSON(),
      keys: { p256dh: "", auth: "" },
    });

    await expect(push.registerPushSubscription()).rejects.toThrow("keys are missing");

    expect(requests.save).not.toHaveBeenCalled();
  });

  it("shares one registration when two feature calls run concurrently", async () => {
    await Promise.all([push.registerPushSubscription(), push.registerPushSubscription()]);

    expect(requests.config).toHaveBeenCalledOnce();
    expect(worker.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(requests.save).toHaveBeenCalledOnce();
  });
});

describe("syncPushSubscription", () => {
  it("does nothing when the browser has no subscription", async () => {
    await push.syncPushSubscription();

    expect(worker.pushManager.getSubscription).toHaveBeenCalledOnce();
    expect(requests.config).not.toHaveBeenCalled();
    expect(requests.save).not.toHaveBeenCalled();
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("saves an existing subscription for the current session without changing it", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);

    await push.syncPushSubscription();

    expect(requests.save).toHaveBeenCalledExactlyOnceWith({ json: subscription.toJSON() });
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it("leaves a subscription with an old VAPID key untouched and does not save it", async () => {
    const oldKey = publicKeyBytes.slice();
    oldKey[1] = 0;
    subscription.options.applicationServerKey = oldKey.buffer;
    worker.pushManager.getSubscription.mockResolvedValue(subscription);

    await push.syncPushSubscription();

    expect(requests.config).toHaveBeenCalledOnce();
    expect(requests.save).not.toHaveBeenCalled();
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it.each(["default", "denied"] as const)(
    "does not look up a subscription or contact the backend when permission is %s",
    async (permission) => {
      notifications.permission = permission;
      worker.pushManager.getSubscription.mockResolvedValue(subscription);

      await expect(push.syncPushSubscription()).rejects.toThrow("permission is required");

      expect(worker.pushManager.getSubscription).not.toHaveBeenCalled();
      expect(requests.config).not.toHaveBeenCalled();
      expect(requests.save).not.toHaveBeenCalled();
      expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
      expect(subscription.unsubscribe).not.toHaveBeenCalled();
    },
  );

  it("does not save an existing subscription if permission is revoked during configuration", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);
    requests.config.mockImplementationOnce(async () => {
      notifications.permission = "denied";
      return Response.json({ publicKey });
    });

    await expect(push.syncPushSubscription()).rejects.toThrow("permission is required");

    expect(requests.save).not.toHaveBeenCalled();
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it("allows explicit registration while a background lookup will find no subscription", async () => {
    let finishLookup!: (value: PushSubscription | null) => void;
    const lookup = new Promise<PushSubscription | null>((resolve) => {
      finishLookup = resolve;
    });
    worker.pushManager.getSubscription.mockReturnValueOnce(lookup);
    const syncing = push.syncPushSubscription();
    await vi.waitFor(() => expect(worker.pushManager.getSubscription).toHaveBeenCalledOnce());

    const registering = push.registerPushSubscription();
    finishLookup(null);
    await Promise.all([syncing, registering]);

    expect(worker.pushManager.getSubscription).toHaveBeenCalledTimes(2);
    expect(requests.config).toHaveBeenCalledOnce();
    expect(worker.pushManager.subscribe).toHaveBeenCalledOnce();
    expect(requests.save).toHaveBeenCalledExactlyOnceWith({ json: subscription.toJSON() });
  });
});

describe("push subscription startup sync", () => {
  it("saves an existing subscription on startup when permission was already granted", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);
    stopSync = push.startPushSubscriptionSync();

    await vi.waitFor(() => expect(requests.save).toHaveBeenCalledOnce());
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it("does not create a subscription on startup or reconnect when none exists", async () => {
    stopSync = push.startPushSubscriptionSync();
    await vi.waitFor(() => expect(worker.pushManager.getSubscription).toHaveBeenCalledOnce());

    browser.dispatchEvent(new Event("online"));

    await vi.waitFor(() => expect(worker.pushManager.getSubscription).toHaveBeenCalledTimes(2));
    expect(requests.config).not.toHaveBeenCalled();
    expect(requests.save).not.toHaveBeenCalled();
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("does nothing without permission and catches up on the next online event", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);
    notifications.permission = "default";
    stopSync = push.startPushSubscriptionSync();
    expect(requests.config).not.toHaveBeenCalled();

    notifications.permission = "granted";
    browser.dispatchEvent(new Event("online"));

    await vi.waitFor(() => expect(requests.save).toHaveBeenCalledOnce());
  });

  it("retries after a failed startup request when the connection returns", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);
    requests.config.mockRejectedValueOnce(new TypeError("Offline"));
    stopSync = push.startPushSubscriptionSync();
    await vi.waitFor(() => expect(requests.config).toHaveBeenCalledOnce());
    expect(requests.save).not.toHaveBeenCalled();

    browser.dispatchEvent(new Event("online"));

    await vi.waitFor(() => expect(requests.save).toHaveBeenCalledOnce());
  });

  it("waits for an in-flight startup sync before retrying on reconnect", async () => {
    worker.pushManager.getSubscription.mockResolvedValue(subscription);
    let finishConfiguration!: (response: Response) => void;
    const configuration = new Promise<Response>((resolve) => {
      finishConfiguration = resolve;
    });
    requests.config.mockReturnValueOnce(configuration);
    stopSync = push.startPushSubscriptionSync();
    await vi.waitFor(() => expect(requests.config).toHaveBeenCalledOnce());

    browser.dispatchEvent(new Event("online"));
    expect(worker.pushManager.getSubscription).toHaveBeenCalledOnce();
    finishConfiguration(new Response(null, { status: 503 }));

    await vi.waitFor(() => expect(requests.save).toHaveBeenCalledOnce());
    expect(requests.config).toHaveBeenCalledTimes(2);
    expect(worker.pushManager.getSubscription).toHaveBeenCalledTimes(2);
    expect(worker.pushManager.subscribe).not.toHaveBeenCalled();
    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it("removes the reconnect listener when stopped", () => {
    notifications.permission = "default";
    const stop = push.startPushSubscriptionSync();
    stop();
    notifications.permission = "granted";

    browser.dispatchEvent(new Event("online"));

    expect(requests.config).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from "vite-plus/test";
import { showPushNotification } from "./push-notifications";

const pushData = (message: unknown) => ({ json: () => message });
const registration = () => ({ showNotification: vi.fn().mockResolvedValue(undefined) });

describe("push notifications", () => {
  it("displays the backend's title and body with the app icon", async () => {
    const worker = registration();

    await showPushNotification(
      worker,
      pushData({
        title: "Erinnerung",
        body: "Dein Fragebogen ist bereit.",
        url: "/questionnaires",
      }),
    );

    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("Erinnerung", {
      body: "Dein Fragebogen ist bereit.",
      icon: "/pwa-192x192.png",
    });
  });

  it("displays a title-only message", async () => {
    const worker = registration();

    await showPushNotification(worker, pushData({ title: "Erinnerung" }));

    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("Erinnerung", {
      body: undefined,
      icon: "/pwa-192x192.png",
    });
  });

  it("displays a fallback when a push has no data", async () => {
    const worker = registration();

    await showPushNotification(worker, null);

    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("helthTW", {
      body: undefined,
      icon: "/pwa-192x192.png",
    });
  });

  it("displays a fallback when the payload is not valid JSON", async () => {
    const worker = registration();

    await showPushNotification(worker, {
      json() {
        throw new SyntaxError("Invalid JSON");
      },
    });

    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("helthTW", {
      body: undefined,
      icon: "/pwa-192x192.png",
    });
  });

  it.each([null, "message", 42, true, [], {}, { title: "  ", body: 42 }])(
    "handles an unexpected payload %j without losing the notification",
    async (message) => {
      const worker = registration();

      await showPushNotification(worker, pushData(message));

      expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("helthTW", {
        body: undefined,
        icon: "/pwa-192x192.png",
      });
    },
  );

  it("keeps a valid body when the title is missing", async () => {
    const worker = registration();

    await showPushNotification(worker, pushData({ body: "Eine neue Nachricht." }));

    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("helthTW", {
      body: "Eine neue Nachricht.",
      icon: "/pwa-192x192.png",
    });
  });

  it("propagates display failures to the service worker's waitUntil promise", async () => {
    const worker = registration();
    worker.showNotification.mockRejectedValueOnce(new Error("Notification unavailable"));

    await expect(showPushNotification(worker, pushData({ title: "Erinnerung" }))).rejects.toThrow(
      "Notification unavailable",
    );
  });
});

export function showPushNotification(
  registration: Pick<ServiceWorkerRegistration, "showNotification">,
  data: { json(): unknown } | null,
): Promise<void> {
  let message: unknown;
  try {
    message = data?.json();
  } catch {
    // Even an empty or malformed push must produce a visible notification.
  }

  const payload = typeof message === "object" && message !== null ? message : {};
  const title =
    "title" in payload && typeof payload.title === "string" && payload.title.trim()
      ? payload.title
      : "helthTW";
  const body = "body" in payload && typeof payload.body === "string" ? payload.body : undefined;

  return registration.showNotification(title, {
    body,
    icon: "/pwa-192x192.png",
  });
}

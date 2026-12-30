import { queryOptions } from "@tanstack/react-query";
import { previewSchedule } from "./preview";

// Home and detail share one schedule. Keep the fixture stable across refetches.
export function previewQuery(mode: string | undefined) {
  const enabled = import.meta.env.DEV && (mode === "1" || mode === "empty" || mode === "error");
  let failOnce = mode === "error";
  const items = enabled && mode !== "empty" ? previewSchedule(Date.now()) : [];
  return queryOptions({
    queryKey: ["questionnaires", "preview", mode] as const,
    enabled,
    staleTime: Infinity,
    retry: false,
    networkMode: "always",
    queryFn: async () => {
      if (failOnce) {
        failOnce = false;
        throw new Error("Preview load failed");
      }
      return items;
    },
  });
}

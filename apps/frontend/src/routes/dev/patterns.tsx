import { createFileRoute, notFound } from "@tanstack/react-router";
import { lazy } from "react";

// The pattern gallery, only in development. The build drops the import, so the page never
// reaches dist/ or the service worker's precache.
const PatternGallery = import.meta.env.DEV
  ? lazy(() =>
      import("@/features/dev/pattern-gallery").then((module) => ({
        default: module.PatternGallery,
      })),
    )
  : () => null;

export const Route = createFileRoute("/dev/patterns")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: PatternGallery,
});

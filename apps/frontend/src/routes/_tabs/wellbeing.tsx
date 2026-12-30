import { createFileRoute } from "@tanstack/react-router";
import { WellbeingPage } from "@/features/wellbeing/wellbeing-page";

export const Route = createFileRoute("/_tabs/wellbeing")({
  component: WellbeingPage,
});

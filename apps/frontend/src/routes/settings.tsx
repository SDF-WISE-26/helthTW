import { createFileRoute } from "@tanstack/react-router";
import { ConnectPasskey } from "@/features/account/connect-passkey";
import { DeleteAllData } from "@/features/account/delete-all-data";
import { Devices } from "@/features/account/devices";
import { OnboardingDrawer } from "@/features/onboarding/onboarding-drawer";
import { ThemeSwitch } from "@/features/settings/theme-switch";

export const Route = createFileRoute("/settings")({
  component: Settings,
});

function Settings() {
  return (
    <>
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <ThemeSwitch />
      <OnboardingDrawer />
      <ConnectPasskey />
      <Devices />
      <DeleteAllData />
    </>
  );
}

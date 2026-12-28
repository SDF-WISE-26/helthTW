import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { DeleteAllData } from "@/features/account/delete-all-data";
import { Devices } from "@/features/account/devices";
import { ProfileDrawer } from "@/features/account/profile-drawer";
import { InstallDrawer } from "@/features/install/install-drawer";
import { OnboardingDrawer } from "@/features/onboarding/onboarding-drawer";
import { PushTestTemporary } from "@/features/push/push-test-temporary";
import { ThemeSwitch } from "@/features/settings/theme-switch";

export const Route = createFileRoute("/settings")({
  component: Settings,
});

function Settings() {
  return (
    <>
      <PageHeader title="Einstellungen" />
      <SectionCard>
        <ThemeSwitch />
        <ProfileDrawer />
        <OnboardingDrawer />
        <InstallDrawer />
        {/* TODO: Remove this temporary Android/iOS push test after #122. */}
        <PushTestTemporary />
      </SectionCard>
      <Devices />
      <Section title="Deine Daten">
        <DeleteAllData />
      </Section>
    </>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { Smartphone } from "lucide-react";
import { ListRowButton } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { installContent } from "@/content/install";
import { DeleteAllData } from "@/features/account/delete-all-data";
import { Devices } from "@/features/account/devices";
import { ProfileDrawer } from "@/features/account/profile-drawer";
import { InstallDrawer } from "@/features/install/install-drawer";
import { OnboardingDrawer } from "@/features/onboarding/onboarding-drawer";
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
        <InstallDrawer>
          <ListRowButton icon={Smartphone} title={installContent.actions.install} />
        </InstallDrawer>
      </SectionCard>
      <Devices />
      <Section title="Deine Daten">
        <DeleteAllData />
      </Section>
    </>
  );
}

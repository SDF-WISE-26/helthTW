import { createFileRoute } from "@tanstack/react-router";
import { Smartphone } from "lucide-react";
import { ListRow } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";

export const Route = createFileRoute("/install")({
  component: Install,
});

// Placeholder: the install steps per system follow.
function Install() {
  return (
    <>
      <PageHeader title="Installieren" />
      <SectionCard>
        <ListRow icon={Smartphone} title="Android" />
        <ListRow icon={Smartphone} title="iOS" />
      </SectionCard>
    </>
  );
}

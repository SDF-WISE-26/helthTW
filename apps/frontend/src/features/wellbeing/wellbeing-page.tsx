import { BookOpen, Phone } from "lucide-react";
import { LevelCard } from "@/components/patterns/level-card";
import { ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import type { Level } from "@/components/patterns/traffic-light";
import { Button } from "@/components/ui/button";
import { wellbeingContent } from "@/content/wellbeing";
import { content as info } from "@/features/info/content";
import { ItemList } from "@/features/info/items/item-list";
import { CallContact } from "./call-contact";
import { ViewSelect } from "./view-select";
import { WellbeingInputs } from "./wellbeing-inputs";
import { useWellbeing, type Wellbeing } from "./wellbeing-query";

const content = wellbeingContent;

const reading = {
  ok: ["nach-dem-einsatz", "rupert"],
  watch: ["nach-dem-einsatz", "erklaervideo-akute-belastung"],
};

export function WellbeingPage() {
  const { data, isError, refetch } = useWellbeing();

  return (
    <>
      <PageHeader title={content.title} />
      <ViewSelect />
      {data && (data.level ? <Assessment {...data} level={data.level} /> : <NoLevel />)}
      {isError && !data && (
        <StatusBanner
          tone="reach"
          title={content.error}
          action={
            <Button variant="link" size="sm" onClick={() => void refetch()}>
              {content.retry}
            </Button>
          }
        />
      )}
    </>
  );
}

function NoLevel() {
  const { title, description, link } = content.none;
  return (
    <>
      <LevelCard level={null} title={title} description={description} />
      <SectionCard>
        <ListRowLink to="/info" icon={BookOpen} title={link} />
      </SectionCard>
    </>
  );
}

function Assessment({ level, firstDays, inputs }: Wellbeing & { level: Level }) {
  const { title, description } = content.levels[level];
  return (
    <>
      <LevelCard
        level={level}
        title={title}
        description={firstDays ? content.firstDays : description}
      />
      {level === "reach" ? <CallContact /> : <Reading level={level} />}
      <SectionCard>
        <ListRowLink to="/info" icon={Phone} title={content.contacts} />
      </SectionCard>
      <WellbeingInputs inputs={inputs} />
    </>
  );
}

function Reading({ level }: { level: keyof typeof reading }) {
  return (
    <Section title={content.helpTitle[level]}>
      <ItemList items={info.items.filter((item) => reading[level].includes(item.id))} />
    </Section>
  );
}

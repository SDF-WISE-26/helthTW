import { differenceInCalendarDays, parseISO } from "date-fns";
import { ClipboardList, MessageCircle, Moon, Siren, type LucideIcon } from "lucide-react";
import { ListRow } from "@/components/patterns/list-row";
import { Section } from "@/components/patterns/section";
import { SectionCard } from "@/components/patterns/section-card";
import { wellbeingContent } from "@/content/wellbeing";
import type { WellbeingInput } from "./wellbeing-query";

const content = wellbeingContent.inputs;

const icons: Record<WellbeingInput["source"], LucideIcon> = {
  questionnaire: ClipboardList,
  chat: MessageCircle,
  fitness: Moon,
  incident: Siren,
};

function daysAgo(date: string) {
  const days = differenceInCalendarDays(new Date(), parseISO(date));
  if (days <= 0) return content.today;
  if (days === 1) return content.yesterday;
  return days < 14 ? content.days(days) : content.weeks(Math.floor(days / 7));
}

// A new source needs its texts here.
function describe(input: WellbeingInput) {
  switch (input.source) {
    case "questionnaire": {
      const level = content.questionnaire[input.level];
      return {
        title: content.questionnaires[input.id] ?? input.title,
        description: input.notBetter ? content.notBetter(level) : level,
        meta: daysAgo(input.answeredAt),
      };
    }
    case "chat":
    case "fitness": {
      const texts = content[input.source];
      return { title: texts.title, description: texts[input.level], meta: texts.meta };
    }
    case "incident":
      return { title: content.incident, meta: daysAgo(input.date) };
  }
}

// What the level is based on.
export function WellbeingInputs({ inputs }: { inputs: WellbeingInput[] }) {
  return (
    <Section title={wellbeingContent.inputsTitle}>
      <SectionCard>
        {inputs.map((input) => (
          <ListRow
            key={"id" in input ? `${input.source}-${input.id}` : input.source}
            icon={icons[input.source]}
            {...describe(input)}
          />
        ))}
      </SectionCard>
    </Section>
  );
}

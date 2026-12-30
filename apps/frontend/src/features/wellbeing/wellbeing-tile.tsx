import { FeatureTile } from "@/components/patterns/feature-tile";
import { TrafficLight } from "@/components/patterns/traffic-light";
import { wellbeingContent } from "@/content/wellbeing";
import { CallContact } from "./call-contact";
import { useWellbeing } from "./wellbeing-query";

const content = wellbeingContent;

export function WellbeingTile() {
  const { data, isError } = useWellbeing();
  const level = data?.level;
  // A failed request must not look like missing answers.
  const noLevel = isError && !data ? content.error : content.tile.none;

  return (
    <>
      <FeatureTile
        to="/wellbeing"
        eyebrow={
          data?.example
            ? `${content.tile.eyebrow} · ${content.example.label}`
            : content.tile.eyebrow
        }
        title={level ? content.levels[level].title : noLevel}
        cta={content.tile.cta}
        {...(level ? { art: <TrafficLight level={level} className="h-24" /> } : { shapes: 1 })}
      />
      {level === "reach" && <CallContact />}
    </>
  );
}

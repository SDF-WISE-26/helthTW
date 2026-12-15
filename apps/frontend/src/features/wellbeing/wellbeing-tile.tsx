import { FeatureTile } from "@/components/patterns/feature-tile";

// Placeholder for the wellbeing score (#73).
export function WellbeingTile() {
  return (
    <FeatureTile
      to="/wellbeing"
      eyebrow="Wellbeing Score"
      title="Hier siehst du bald, wie es dir geht."
      cta="Ansehen"
      shapes={1}
    />
  );
}

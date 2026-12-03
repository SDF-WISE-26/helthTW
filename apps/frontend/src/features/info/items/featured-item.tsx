import { FeatureTile } from "@/components/patterns/feature-tile";
import type { ContentItem } from "../content.ts";
import { kindLabel } from "./item-kind.ts";
import { itemLink } from "./item-link.ts";

// The first article of a topic: readable right here, so it is the suggested start.
export function FeaturedItemCard({ item }: { item: ContentItem }) {
  return (
    <FeatureTile
      {...itemLink(item.id)}
      eyebrow={kindLabel(item)}
      title={item.title}
      description={item.summary}
      cta="Jetzt lesen"
    />
  );
}

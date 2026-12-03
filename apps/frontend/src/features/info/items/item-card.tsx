import { FeatureTile } from "@/components/patterns/feature-tile";
import { ListRowLink } from "@/components/patterns/list-row";
import type { ContentItem } from "../content.ts";
import { itemKinds, kindLabel } from "./item-kind.ts";
import { itemLink } from "./item-link.ts";

// One item as a row, inside a SectionCard. Who it is from tells at a glance whether to trust it.
export function ItemRow({ item }: { item: ContentItem }) {
  return (
    <ListRowLink
      {...itemLink(item.id)}
      icon={itemKinds[item.kind].icon}
      title={item.title}
      description={kindLabel(item)}
      meta={item.source}
    />
  );
}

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

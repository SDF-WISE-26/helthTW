import type { ReactNode } from "react";
import { ListRowLink } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import type { ContentItem } from "../content.ts";
import { itemKinds, kindLabel } from "./item-kind.ts";
import { itemLink } from "./item-link.ts";

// Items as rows in a card, for topics, search and the chat. Who an item is from (the last line)
// tells at a glance whether to trust it.
export function ItemList({ items, empty }: { items: ContentItem[]; empty?: ReactNode }) {
  return (
    <SectionCard empty={empty}>
      {items.map((item) => (
        <ListRowLink
          key={item.id}
          {...itemLink(item.id)}
          icon={itemKinds[item.kind].icon}
          title={item.title}
          description={kindLabel(item)}
          meta={item.source}
        />
      ))}
    </SectionCard>
  );
}

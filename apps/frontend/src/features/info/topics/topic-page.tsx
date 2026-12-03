import { cn } from "cn";
import { content, topicItems } from "../content";
import { SectionCard } from "@/components/patterns/section-card";
import { FeaturedItemCard, ItemRow } from "../items/item-card.tsx";
import { summarizeKinds } from "../items/item-kind.ts";
import { InfoNotFound } from "../not-found";
import { Shapes } from "@/components/patterns/shapes";
import { coverHeader, topicSurface, topicTransition } from "./topic-look";

// A topic with all its items. The header repeats the topic card, so the tap feels continuous.
export function TopicPage({ topicId }: { topicId: string }) {
  const index = content.topics.findIndex((topic) => topic.id === topicId);
  if (index === -1) return <InfoNotFound />;

  const topic = content.topics[index];
  const items = topicItems(topic.id);
  const featured = items.find((item) => item.kind === "article");
  const rest = items.filter((item) => item !== featured);

  return (
    <>
      <header
        style={topicTransition(topic.id, "card")}
        className={cn(coverHeader, topicSurface(index))}
      >
        <h1
          style={topicTransition(topic.id, "title")}
          className="font-heading text-2xl font-semibold"
        >
          {topic.title}
        </h1>
        {items.length > 0 && (
          <p style={topicTransition(topic.id, "meta")} className="text-sm text-white/85">
            {summarizeKinds(items)}
          </p>
        )}
        <Shapes
          variant={index}
          style={topicTransition(topic.id, "art")}
          className="absolute right-0 bottom-0 aspect-[7/6] h-28"
        />
      </header>

      {topic.description && <p className="mt-1">{topic.description}</p>}

      {featured && (
        <div className="mt-2">
          <FeaturedItemCard item={featured} />
        </div>
      )}

      {(rest.length > 0 || !featured) && (
        <section aria-labelledby="topic-items" className="mt-4 flex flex-col gap-3">
          <h2 id="topic-items" className="text-lg font-semibold">
            {featured ? "Mehr zum Thema" : "Beiträge"}
          </h2>
          {rest.length > 0 ? (
            <SectionCard>
              {rest.map((item) => (
                <ItemRow key={item.id} item={item} />
              ))}
            </SectionCard>
          ) : (
            <p className="text-muted-foreground">Zu diesem Thema gibt es noch keine Beiträge.</p>
          )}
        </section>
      )}
    </>
  );
}

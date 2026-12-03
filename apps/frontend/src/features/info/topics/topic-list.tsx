import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { content, topicItems } from "../content";
import type { Topic } from "../content";
import { summarizeKinds } from "../items/item-kind.ts";
import { Shapes } from "@/components/patterns/shapes";
import { coverCard, topicSurface, topicTransition } from "./topic-look";

export function TopicList() {
  return (
    <ul className="flex flex-col gap-3">
      {content.topics.map((topic, index) => (
        <li key={topic.id}>
          <TopicCard topic={topic} index={index} />
        </li>
      ))}
    </ul>
  );
}

function TopicCard({ topic, index }: { topic: Topic; index: number }) {
  const items = topicItems(topic.id);

  return (
    <Link
      to="/info/$topic"
      params={{ topic: topic.id }}
      style={topicTransition(topic.id, "card")}
      className={cn(coverCard, topicSurface(index))}
    >
      <span
        style={topicTransition(topic.id, "title")}
        className="font-heading text-lg font-semibold"
      >
        {topic.title}
      </span>
      {items.length > 0 && (
        <span style={topicTransition(topic.id, "meta")} className="text-sm text-white/85">
          {summarizeKinds(items)}
        </span>
      )}
      <Shapes
        variant={index}
        style={topicTransition(topic.id, "art")}
        className="absolute right-0 bottom-0 aspect-[7/6] h-28"
      />
    </Link>
  );
}

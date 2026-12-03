import { EmptyState } from "@/components/patterns/empty-state";

export function ChatEmpty() {
  return (
    <EmptyState
      title="Hallo, wie geht es dir?"
      description="Fang an zu tippen und lass uns reden"
    />
  );
}

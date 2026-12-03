import type { ReactNode } from "react";

// The screen's main action, after the content and pushed to the bottom when the content is
// short, in reach of the thumb. Not sticky: a pinned bar covers the field that has focus on long
// forms. Put one <Button size="lg"> in it, at most a second one with variant="outline" above it.
export function BottomActions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-2 pt-3 *:w-full">{children}</div>;
}

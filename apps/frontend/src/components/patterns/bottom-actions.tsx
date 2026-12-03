import type { ReactNode } from "react";

// The screen's main action, at the bottom and always in reach of the thumb. It stays visible
// while the content scrolls. Put one <Button size="lg"> in it, at most a second one with
// variant="outline" above it.
export function BottomActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-auto -mb-4 flex flex-col gap-2 bg-background px-4 pt-3 pb-4 *:w-full">
      {children}
    </div>
  );
}

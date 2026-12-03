import { useId, type ReactNode } from "react";

// A part of a screen with its own heading (h2), e.g. "Kontakte" under the topics.
// `action` sits right of the heading, e.g. a small "Alle" link.
export function Section({
  title,
  action,
  children,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id} className="mt-3 flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

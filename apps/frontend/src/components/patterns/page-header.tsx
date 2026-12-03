import type { ReactNode } from "react";

// The top of every screen: its title (the one h1) and optionally a sentence about it. Left-aligned.
export function PageHeader({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
      {description && <p className="text-muted-foreground">{description}</p>}
      {children}
    </header>
  );
}

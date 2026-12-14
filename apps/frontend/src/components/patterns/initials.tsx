import { cn } from "cn";

// A person's or organisation's initials in a circle, in front of a row: "DB".
export function Initials({ text, muted = false }: { text: string; muted?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
        muted ? "bg-muted text-muted-foreground" : "bg-secondary text-secondary-foreground",
      )}
    >
      {text}
    </span>
  );
}

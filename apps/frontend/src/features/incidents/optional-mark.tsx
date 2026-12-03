import { incidentsContent } from "@/content/incidents";

// Right of a label, so a warmly worded question still reads as optional at a glance.
export function OptionalMark() {
  return (
    <span className="shrink-0 text-sm font-normal text-muted-foreground">
      {incidentsContent.form.optional}
    </span>
  );
}

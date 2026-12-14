import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";

// Recording an incident is the main action: green, full width, at the bottom where the thumb is.
export function RecordIncidentButton() {
  return (
    <Button asChild size="lg" className="mt-auto h-tap-lg w-full">
      <Link to="/incidents/new">
        <Plus aria-hidden="true" className="size-5" />
        {/* The size sits on a span: cn reads text-label as a color and would drop the white text. */}
        <span className="text-label">{incidentsContent.recordButton}</span>
      </Link>
    </Button>
  );
}

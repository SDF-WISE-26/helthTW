import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";

// `secondary` when the screen already has a more important action.
export function RecordIncidentButton({ secondary = false }: { secondary?: boolean }) {
  return (
    <BottomActions>
      <Button asChild size="lg" variant={secondary ? "outline" : "default"}>
        <Link to="/incidents/new">
          <Plus aria-hidden="true" />
          {incidentsContent.recordButton}
        </Link>
      </Button>
    </BottomActions>
  );
}

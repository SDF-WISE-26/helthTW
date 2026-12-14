import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";

export function RecordIncidentButton() {
  return (
    <BottomActions>
      <Button asChild size="lg">
        <Link to="/incidents/new">
          <Plus aria-hidden="true" />
          {incidentsContent.recordButton}
        </Link>
      </Button>
    </BottomActions>
  );
}

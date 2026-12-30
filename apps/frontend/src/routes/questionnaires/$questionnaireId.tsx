import { Link, createFileRoute } from "@tanstack/react-router";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { PageHeader } from "@/components/patterns/page-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/questionnaires/$questionnaireId")({
  validateSearch: (search): { scheduledId?: number } =>
    typeof search.scheduledId === "number" &&
    Number.isSafeInteger(search.scheduledId) &&
    search.scheduledId > 0
      ? { scheduledId: search.scheduledId }
      : {},
  component: Questionnaire,
});

// Placeholder: the questions follow.
function Questionnaire() {
  return (
    <>
      <PageHeader title="Check-in" description="Fragen" />
      <BottomActions>
        <Button asChild size="lg">
          <Link to="/">Absenden</Link>
        </Button>
      </BottomActions>
    </>
  );
}

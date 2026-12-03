import { Link, createFileRoute } from "@tanstack/react-router";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { PageHeader } from "@/components/patterns/page-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/questionnaires/$questionnaireId")({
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

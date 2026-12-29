import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { questionnaires } from "@helthtw/shared/questionnaires";
import { toast } from "sonner";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { PageHeader } from "@/components/patterns/page-header";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSubmitAnswers } from "@/features/questionnaires/questionnaire-queries";

export const Route = createFileRoute("/questionnaires/$questionnaireId")({
  component: Questionnaire,
});

type Answer = string | string[] | number | boolean;

function Questionnaire() {
  const { questionnaireId } = Route.useParams();
  const template = questionnaires.find((q) => q.id === questionnaireId);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [open, setOpen] = useState<number | null>(null);
  const submit = useSubmitAnswers(questionnaireId);
  const navigate = useNavigate();

  if (!template) {
    return <PageHeader title="Fragebogen nicht gefunden" />;
  }

  const total = template.questions.length;
  const done = template.questions.filter((q) => answers[q.id] !== undefined).length;

  if (open === null) {
    return (
      <>
        <PageHeader
          title={template.title}
          description="Du kannst die Fragen in beliebiger Reihenfolge beantworten."
        />

        <p className="text-sm font-medium">
          {done} von {total} beantwortet
        </p>
        <Progress value={(done / total) * 100} />

        <ul className="flex flex-col">
          {template.questions.map((q, i) => (
            <li key={q.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-left"
                onClick={() => setOpen(i)}
              >
                <span className="line-clamp-2">
                  {i + 1}. {q.text}
                </span>
                <span className="shrink-0 text-sm text-muted-foreground">
                  {answers[q.id] !== undefined ? "Beantwortet" : "Offen"}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <BottomActions>
          {done < total && (
            <p className="text-center text-sm text-muted-foreground">
              Noch {total - done} Fragen offen
            </p>
          )}
          <Button
            size="lg"
            disabled={done < total || submit.isPending}
            onClick={() =>
              submit.mutate(answers, {
                onSuccess: () => {
                  toast.success("Deine Antworten wurden gespeichert.");
                  void navigate({ to: "/" });
                },
              })
            }
          >
            Absenden
          </Button>
        </BottomActions>
      </>
    );
  }

  const question = template.questions[open];
  const answered = answers[question.id] !== undefined;

  return (
    <>
      <PageHeader title={template.title} description={`Frage ${open + 1}`} />

      <p className="text-lg font-medium">{question.text}</p>

      {question.type === "select-one" && (
        <ChoiceGroup
          aria-label={question.text}
          value={(answers[question.id] as string) ?? ""}
          onValueChange={(value) => setAnswers({ ...answers, [question.id]: value })}
        >
          {question.options.map((option) => (
            <ChoiceCard key={option.value} value={option.value} label={option.label} />
          ))}
        </ChoiceGroup>
      )}

      <BottomActions>
        <Button size="lg" disabled={!answered} onClick={() => setOpen(null)}>
          Speichern und zur Übersicht
        </Button>
      </BottomActions>
    </>
  );
}

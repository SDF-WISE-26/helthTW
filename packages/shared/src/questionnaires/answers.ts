import type { Answers, Question, QuestionnaireTemplate } from "./index";

const isValid = (question: Question, answer: Answers[string]): boolean => {
  switch (question.type) {
    case "select-one":
      return typeof answer === "string" && question.options.some((o) => o.value === answer);
    case "select-multiple":
      return (
        Array.isArray(answer) &&
        new Set(answer).size === answer.length &&
        answer.every((value) => question.options.some((o) => o.value === value))
      );
    case "number":
      return (
        typeof answer === "number" &&
        Number.isInteger(answer) &&
        answer >= question.min &&
        answer <= question.max
      );
    case "yes-no":
      return typeof answer === "boolean";
  }
};

// Only names questions, never the answers: they are health data.
export const checkAnswers = (template: QuestionnaireTemplate, answers: Answers): string[] => {
  const problems: string[] = [];
  const ids = new Set(template.questions.map((question) => question.id));
  for (const id of Object.keys(answers)) {
    if (!ids.has(id)) problems.push(`Unknown question "${id}"`);
  }
  for (const question of template.questions) {
    const answer = answers[question.id];
    if (answer === undefined) problems.push(`Missing answer for "${question.id}"`);
    else if (!isValid(question, answer)) problems.push(`Invalid answer for "${question.id}"`);
  }
  return problems;
};

const pointsOf = (question: Question, answer: Answers[string]): number => {
  if (question.type === "number") return Number(answer);
  if (question.type === "yes-no") return 0;
  const chosen: unknown[] = Array.isArray(answer) ? answer : [answer];
  return question.options
    .filter((option) => chosen.includes(option.value))
    .reduce((sum, option) => sum + (option.points ?? 0), 0);
};

// Expects answers that passed checkAnswers. Null if the questionnaire has no scoring rule.
export const scoreAnswers = (template: QuestionnaireTemplate, answers: Answers): number | null => {
  if (!template.scoring) return null;
  let score = 0;
  for (const id of template.scoring.sum) {
    const question = template.questions.find((q) => q.id === id);
    const answer = answers[id];
    if (question && answer !== undefined) score += pointsOf(question, answer);
  }
  return score;
};

import { describe, expect, it } from "vite-plus/test";
import { checkAnswers, scoreAnswers, type Answers, type QuestionnaireTemplate } from "./index";
import { isi } from "./isi";

const template: QuestionnaireTemplate = {
  id: "test",
  title: "Test",
  tags: ["test"],
  questions: [
    {
      id: "one",
      type: "select-one",
      text: "?",
      options: [
        { value: "a", label: "A", points: 1 },
        { value: "b", label: "B", points: 2 },
      ],
    },
    {
      id: "many",
      type: "select-multiple",
      text: "?",
      options: [
        { value: "x", label: "X", points: 1 },
        { value: "y", label: "Y", points: 3 },
      ],
    },
    { id: "count", type: "number", text: "?", min: 0, max: 10 },
    { id: "safe", type: "yes-no", text: "?", safety: false },
  ],
  scoring: { sum: ["one", "many", "count"] },
};

const valid: Answers = { one: "b", many: ["x", "y"], count: 4, safe: true };

describe("checkAnswers", () => {
  it("accepts an answer of every type", () => {
    expect(checkAnswers(template, valid)).toEqual([]);
  });

  it("accepts no choice in a select-multiple question", () => {
    expect(checkAnswers(template, { ...valid, many: [] })).toEqual([]);
  });

  it("reports a missing answer", () => {
    const { count: _count, ...rest } = valid;
    expect(checkAnswers(template, rest)).toEqual(['Missing answer for "count"']);
  });

  it("reports an answer to an unknown question", () => {
    expect(checkAnswers(template, { ...valid, other: 1 })).toEqual(['Unknown question "other"']);
  });

  it.each<[string, Answers]>([
    ["an option that does not exist", { ...valid, one: "c" }],
    ["a list in a select-one question", { ...valid, one: ["a"] }],
    ["an option listed twice", { ...valid, many: ["x", "x"] }],
    ["an unknown option in a select-multiple question", { ...valid, many: ["z"] }],
    ["a number above the maximum", { ...valid, count: 11 }],
    ["a number below the minimum", { ...valid, count: -1 }],
    ["a number with decimals", { ...valid, count: 1.5 }],
    ["text in a number question", { ...valid, count: "4" }],
    ["text in a yes-no question", { ...valid, safe: "yes" }],
  ])("rejects %s", (_name, answers) => {
    expect(checkAnswers(template, answers)).toHaveLength(1);
  });

  it("does not repeat the answers in its messages", () => {
    const problems = checkAnswers(template, { ...valid, one: "secret-value" });
    expect(problems.join()).not.toContain("secret-value");
  });
});

describe("scoreAnswers", () => {
  it("adds the points of the scored questions and ignores the others", () => {
    expect(scoreAnswers(template, valid)).toBe(2 + 4 + 4);
  });

  it("is null without a scoring rule", () => {
    const { scoring: _scoring, ...withoutScoring } = template;
    expect(scoreAnswers(withoutScoring, valid)).toBeNull();
  });
});

describe("isi", () => {
  const pick = (index: number): Answers =>
    Object.fromEntries(
      isi.questions.map((q) => [q.id, q.type === "select-one" ? q.options[index]!.value : ""]),
    );

  it("scores 0 for the first answers and 28 for the last", () => {
    expect(checkAnswers(isi, pick(0))).toEqual([]);
    expect(scoreAnswers(isi, pick(0))).toBe(0);
    expect(scoreAnswers(isi, pick(4))).toBe(28);
  });
});

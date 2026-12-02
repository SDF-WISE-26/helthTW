import { describe, expect, it } from "vite-plus/test";
import { articleSections } from "./article-section";

describe("articleSections", () => {
  it("returns each section with its paragraphs, without text before the first heading", () => {
    const markdown = [
      "Intro",
      "",
      "## Eins",
      "",
      "A",
      "weiter",
      "",
      "",
      "B",
      "",
      "## Zwei",
      "",
      "C",
    ];
    expect(articleSections(markdown.join("\n"))).toEqual([
      { heading: "Eins", paragraphs: ["A\nweiter", "B"] },
      { heading: "Zwei", paragraphs: ["C"] },
    ]);
  });

  it("keeps a paragraph that follows its heading without a blank line", () => {
    expect(articleSections("## Eins\nA")).toEqual([{ heading: "Eins", paragraphs: ["A"] }]);
  });

  it("returns nothing for Markdown without sections", () => {
    expect(articleSections("Nur Text")).toEqual([]);
  });
});

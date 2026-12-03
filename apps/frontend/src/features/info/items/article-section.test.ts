import { describe, expect, it } from "vite-plus/test";
import { articleSections } from "./article-section";

describe("articleSections", () => {
  it("returns the text before the first heading and each section with its body", () => {
    const markdown = ["Intro", "", "## Eins", "", "A", "weiter", "", "B", "", "## Zwei", "C"];
    expect(articleSections(markdown.join("\n"))).toEqual({
      intro: "Intro",
      sections: [
        { heading: "Eins", body: "A\nweiter\n\nB" },
        { heading: "Zwei", body: "C" },
      ],
    });
  });

  it("does not split at deeper headings", () => {
    expect(articleSections("## Eins\n### Unter\nA").sections).toEqual([
      { heading: "Eins", body: "### Unter\nA" },
    ]);
  });

  it("returns no sections for Markdown without headings", () => {
    expect(articleSections("Nur Text")).toEqual({ intro: "Nur Text", sections: [] });
  });
});

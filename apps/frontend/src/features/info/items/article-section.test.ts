import { describe, expect, it } from "vite-plus/test";
import { articleSection, sectionParagraphs } from "./article-section";

const markdown = ["Intro", "", "## Eins", "", "A", "", "B", "", "## Zwei", "", "C"].join("\n");

describe("articleSection", () => {
  it("returns the section with its heading, up to the next heading", () => {
    expect(articleSection(markdown, "Eins")).toBe("## Eins\n\nA\n\nB");
  });

  it("returns the last section up to the end", () => {
    expect(articleSection(markdown, "Zwei")).toBe("## Zwei\n\nC");
  });

  it("returns undefined for an unknown heading", () => {
    expect(articleSection(markdown, "Drei")).toBeUndefined();
  });

  it("does not match a heading that only starts the same", () => {
    expect(articleSection("## Eins und mehr\n\nA", "Eins")).toBeUndefined();
  });
});

describe("sectionParagraphs", () => {
  it("splits a section into its paragraphs, without the heading", () => {
    expect(sectionParagraphs("## Eins\n\nA\nweiter\n\n\nB")).toEqual(["A\nweiter", "B"]);
  });
});

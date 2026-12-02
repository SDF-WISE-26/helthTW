import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vite-plus/test";
import { articleSections } from "../info/items/article-section";
import { tipsSource } from "./tips-source";

// Read from content/ directly, the file name is the item id.
const article = readFileSync(
  fileURLToPath(new URL(`../../../../../content/items/${tipsSource.itemId}.md`, import.meta.url)),
  "utf8",
);

it("the tips article has sections, each with text", () => {
  const sections = articleSections(article);
  expect(sections.length).toBeGreaterThan(0);
  for (const section of sections) expect(section.paragraphs.length).toBeGreaterThan(0);
});

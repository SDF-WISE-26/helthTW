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

it("the tips article has the section the tips summarize", () => {
  const headings = articleSections(article).sections.map((section) => section.heading);
  expect(headings).toContain(tipsSource.section);
});

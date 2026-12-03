import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vite-plus/test";
import { articleSections } from "../info/items/article-section";
import { talkSource } from "./talk-source";

// Read from content/ directly, the file name is the id.
const contentFile = (path: string) =>
  fileURLToPath(new URL(`../../../../../content/${path}`, import.meta.url));

it("the article has the sections that 'Wann reden?' summarizes", () => {
  const article = readFileSync(contentFile(`items/${talkSource.itemId}.md`), "utf8");
  const headings = articleSections(article).sections.map((section) => section.heading);
  for (const section of talkSource.sections) expect(headings).toContain(section);
});

it("the contacts exist and belong to the group the link opens", () => {
  for (const id of talkSource.contactIds) {
    const file = contentFile(`contacts/${id}.yaml`);
    expect(existsSync(file), id).toBe(true);
    expect(readFileSync(file, "utf8")).toMatch(
      new RegExp(`^category: ${talkSource.categoryId}$`, "m"),
    );
  }
});

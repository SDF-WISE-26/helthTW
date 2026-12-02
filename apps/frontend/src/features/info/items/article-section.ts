export type ArticleSection = { heading: string; paragraphs: string[] };

// The `## ` sections of an article's Markdown, each with its paragraphs. Lets a screen show an
// article in parts without copying its text. Text before the first heading is left out.
export function articleSections(markdown: string): ArticleSection[] {
  const sections: ArticleSection[] = [];
  let current: ArticleSection | undefined;
  for (const block of markdown.split(/\n\s*\n/)) {
    const [first = "", ...rest] = block.trim().split("\n");
    if (first.startsWith("## ")) {
      current = { heading: first.slice(3).trim(), paragraphs: [] };
      sections.push(current);
      const body = rest.join("\n").trim();
      if (body) current.paragraphs.push(body);
    } else if (current && first) {
      current.paragraphs.push(block.trim());
    }
  }
  return sections;
}

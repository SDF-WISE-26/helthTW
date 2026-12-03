export type ArticleSection = { heading: string; body: string };

// Splits an article's Markdown at its `## ` headings into the text before them and its sections,
// each with its Markdown body. Lets the sheet show a long article one section at a time.
export function articleSections(markdown: string): { intro: string; sections: ArticleSection[] } {
  const [intro = "", ...parts] = markdown.split(/^## /m);
  return {
    intro: intro.trim(),
    sections: parts.map((part) => {
      const [heading = "", ...body] = part.split("\n");
      return { heading: heading.trim(), body: body.join("\n").trim() };
    }),
  };
}

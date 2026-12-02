// One `## ` section of an article's Markdown, heading included, up to the next `## ` heading.
// Lets a screen show part of an article without copying its text.
export function articleSection(markdown: string, heading: string): string | undefined {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return undefined;
  const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
  return lines
    .slice(start, end === -1 ? undefined : end)
    .join("\n")
    .trim();
}

// The paragraphs of a section from articleSection, without its heading, to show them one by one.
export function sectionParagraphs(section: string): string[] {
  return section
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "" && !paragraph.startsWith("## "));
}

// Fails when screen code styles past the design system (docs/design-system.md).
// Checks every .tsx/.ts under src/ except components/ui/ (shadcn, changed there on purpose).
// A line that really needs an exception ends with the comment `ui-check-ignore: <reason>`.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../src/", import.meta.url));
const skip = ["components/ui/", "routeTree.gen.ts", "sw.ts"];

// Every pattern starts with (?<![\w-]): a class follows a quote, space or variant colon, never a
// word or a hyphen, so an id like "search-text-title" is no text size.
const rules: { pattern: RegExp; message: string }[] = [
  {
    pattern:
      /(?<![\w-])text-(?:xl|[4-9]xl|display|title|card-title|heading|body-lg|body|label|small|caption)\b/,
    message: "text size outside the scale: text-xs, -sm, -base, -lg, -2xl or -3xl",
  },
  {
    pattern: /(?<![\w-])font-(?:thin|extralight|light|bold|extrabold|black)\b/,
    message: "font weight outside the scale: font-normal, font-medium or font-semibold",
  },
  {
    pattern: /(?<![\w-])rounded(?:-[trblse]{1,2})?-(?:2xl|3xl|4xl)\b/,
    message:
      "radius outside the scale: rounded-xl for surfaces, rounded-lg for controls, rounded-full",
  },
  {
    pattern:
      /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|decoration|divide|from|via|to|accent|caret|shadow)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
    message:
      "Tailwind palette colour: use a theme colour (primary, secondary, muted, status-ok, ...)",
  },
  {
    // Arbitrary values for colour, type, space, size and radius. Allowed: env() and var() (safe
    // areas, tokens), viewport units like 90dvh, and inherit.
    pattern:
      /(?<![\w-])(?:text|bg|border|ring|fill|stroke|shadow|rounded(?:-[trblse]{1,2})?|leading|tracking|p[trblxyse]?|m[trblxyse]?|gap(?:-[xy])?|space-[xy]|w|h|size|min-[wh]|max-[wh])-\[(?![^\]]*(?:env\(|var\(|\d[sdl]?v[hw]\b|inherit))/,
    message: "arbitrary value: use the scale or a token, or add the token to index.css",
  },
];

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

let count = 0;
for (const file of files(root)) {
  const name = relative(root, file).replaceAll("\\", "/");
  if (skip.some((prefix) => name.startsWith(prefix))) continue;
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, index) => {
      if (line.includes("ui-check-ignore:")) return;
      for (const rule of rules) {
        const match = line.match(rule.pattern);
        if (!match) continue;
        count++;
        console.error(`src/${name}:${index + 1}  ${match[0]}  ${rule.message}`);
      }
    });
}

if (count > 0) {
  console.error(`\n${count} UI check problem(s). Rules: docs/design-system.md`);
  process.exit(1);
}
console.log("UI check: ok");

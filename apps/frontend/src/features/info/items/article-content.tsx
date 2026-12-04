import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ArticleBody } from "./article-body.tsx";
import { articleSections } from "./article-section.ts";

// An article in the sheet. Its `## ` sections open one at a time, the first one is open, so a long
// article like "Nach dem Einsatz" is read one phase at a time. Without sections: the whole text.
export function ArticleContent({ markdown }: { markdown: string }) {
  const { intro, sections } = articleSections(markdown);
  if (sections.length === 0) return <ArticleBody markdown={markdown} />;

  return (
    <div className="flex flex-col gap-3">
      {intro && <ArticleBody markdown={intro} />}
      <Accordion type="single" collapsible defaultValue={sections[0].heading}>
        {sections.map((section) => (
          <AccordionItem key={section.heading} value={section.heading}>
            <AccordionTrigger className="min-h-tap-min items-center">
              {/* The trigger sets text-sm, the span gives the heading the app's label size. */}
              <span className="text-label">{section.heading}</span>
            </AccordionTrigger>
            <AccordionContent className="pb-4">
              <ArticleBody markdown={section.body} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

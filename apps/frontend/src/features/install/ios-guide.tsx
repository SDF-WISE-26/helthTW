import { installContent as content } from "@/content/install";

export function IosGuide() {
  return (
    <>
      <p>{content.ios.description}</p>
      <ol className="list-decimal space-y-3 pl-5">
        {content.ios.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="rounded-lg border border-border bg-muted p-4 text-sm leading-relaxed">
        {content.ios.pushHint}
      </p>
    </>
  );
}

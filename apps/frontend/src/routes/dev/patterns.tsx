import { createFileRoute, notFound } from "@tanstack/react-router";
import { Archive, BookOpen, FileText, MessageCircle, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BottomActions } from "@/components/patterns/bottom-actions";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { EmptyState } from "@/components/patterns/empty-state";
import { FeatureTile, type FeatureTileTone } from "@/components/patterns/feature-tile";
import { ListRow, ListRowButton, ListRowLink } from "@/components/patterns/list-row";
import { PageHeader } from "@/components/patterns/page-header";
import { Section } from "@/components/patterns/section";
import { CardFooterLink, CardNote, SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// The design system on one page (docs/design-system.md): every token and pattern, light and
// dark through the settings. Only in development, the build answers with "not found".
export const Route = createFileRoute("/dev/patterns")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  component: Patterns,
});

// The text scale: Tailwind's sizes, only these six. Each line names the role it is for.
const textStyles = [
  ["font-heading text-3xl font-medium", "3xl heading font: splash, onboarding"],
  ["font-heading text-2xl font-medium", "2xl heading font: page title"],
  ["font-heading text-lg font-medium", "lg heading font: tile title, empty state"],
  ["text-lg font-semibold", "lg semibold: section heading"],
  ["text-base", "base: running text"],
  ["text-base font-medium", "base medium: row titles, labels"],
  ["text-sm", "sm: details, descriptions"],
  ["text-xs", "xs: meta, eyebrows"],
] as const;

const colours = [
  ["bg-background", "background"],
  ["bg-card", "card"],
  ["bg-primary", "primary"],
  ["bg-secondary", "secondary"],
  ["bg-muted", "muted"],
  ["bg-destructive", "destructive"],
  ["bg-sun", "sun (shapes only)"],
  ["bg-status-ok-surface", "status-ok"],
  ["bg-status-watch-surface", "status-watch"],
  ["bg-status-reach-surface", "status-reach"],
  ["bg-topic-1", "topic-1"],
  ["bg-topic-2", "topic-2"],
  ["bg-topic-3", "topic-3"],
  ["bg-topic-4", "topic-4"],
] as const;

const tones: FeatureTileTone[] = ["soft", "deep"];

function Patterns() {
  const [choice, setChoice] = useState("now");

  return (
    <>
      <PageHeader
        title="Design system"
        description="Tokens and patterns. Screens are built from these, see docs/design-system.md."
      />

      <Demo name="Text styles">
        <div className="flex flex-col gap-2">
          {textStyles.map(([className, label]) => (
            <p key={className} className={className}>
              {label} <code className="text-xs text-muted-foreground">{className}</code>
            </p>
          ))}
        </div>
      </Demo>

      <Demo name="Colours">
        <div className="grid grid-cols-3 gap-2">
          {colours.map(([className, label]) => (
            <div key={className} className="flex flex-col gap-1">
              <span className={`h-12 rounded-xl ring-1 ring-foreground/10 ${className}`} />
              <code className="text-xs text-muted-foreground">{label}</code>
            </div>
          ))}
        </div>
      </Demo>

      <Demo name="Button">
        <div className="flex flex-col gap-2">
          <Button size="lg">size=&quot;lg&quot;: main action</Button>
          <Button>default</Button>
          <Button variant="outline">variant=&quot;outline&quot;</Button>
          <Button variant="secondary">variant=&quot;secondary&quot;</Button>
          <Button variant="destructive">variant=&quot;destructive&quot;</Button>
          <div className="flex gap-2">
            <Button size="sm" variant="outline">
              size=&quot;sm&quot;
            </Button>
            <Button size="sm" variant="ghost">
              ghost
            </Button>
          </div>
        </div>
      </Demo>

      <Demo name="Input">
        <Input placeholder="Placeholder" />
      </Demo>

      <Demo name="Section">
        <Section
          title="Kontakte"
          action={
            <Button size="sm" variant="ghost">
              Alle
            </Button>
          }
        >
          <p className="text-muted-foreground">Content of the section.</p>
        </Section>
      </Demo>

      <Demo name="FeatureTile">
        <div className="flex flex-col gap-3">
          <FeatureTile
            to="/dev/patterns"
            eyebrow="Artikel · 5 Min. lesen"
            title="Nach dem Einsatz"
            description="Was dir in den ersten Stunden, Tagen und Wochen hilft."
            cta="Jetzt lesen"
            shapes={0}
          />
          {tones.slice(1).map((tone) => (
            <FeatureTile
              key={tone}
              to="/dev/patterns"
              tone={tone}
              title={`tone="${tone}"`}
              meta="1 Artikel · 1 PDF"
              shapes={2}
            />
          ))}
        </div>
      </Demo>

      <Demo name="SectionCard + ListRow">
        <SectionCard
          title="Aktive Einsätze"
          footer={<CardFooterLink to="/dev/patterns">Alle Einsätze ansehen (3)</CardFooterLink>}
        >
          <ListRowLink
            to="/dev/patterns"
            title="Do., 3. Dezember"
            description="11:05 Uhr · Tag 1"
            meta="0 von 1 Schritt"
          />
          <ListRowLink
            to="/dev/patterns"
            icon={BookOpen}
            title="ListRowLink with icon"
            description="Navigates"
          />
          <ListRowButton
            icon={MessageCircle}
            title="ListRowButton"
            description="Does something here"
          />
          <ListRow
            initials="DB"
            title="ListRow with initials"
            description="Static, trailing optional"
            trailing={
              <Button size="sm" variant="outline">
                Anrufen
              </Button>
            }
          />
          <ListRow icon={Archive} title="muted" description="Archived" muted />
        </SectionCard>
        <SectionCard title="Empty card">
          <CardNote>Du hast noch keinen Einsatz festgehalten.</CardNote>
        </SectionCard>
      </Demo>

      <Demo name="ChoiceGroup + ChoiceCard">
        <ChoiceGroup value={choice} onValueChange={setChoice}>
          <ChoiceCard value="now" label="Gerade eben" />
          <ChoiceCard
            value="other"
            label="Zu einem anderen Zeitpunkt"
            description="Optional second line"
          >
            <Input placeholder="Shown while selected" />
          </ChoiceCard>
        </ChoiceGroup>
      </Demo>

      <Demo name="StatusBanner">
        <div className="flex flex-col gap-2">
          <StatusBanner tone="ok" title="Einsatz gespeichert" />
          <StatusBanner
            tone="watch"
            title="Offline"
            description="Gespeichert wird, sobald du wieder online bist."
          />
          <StatusBanner
            tone="reach"
            title="Konnte nicht geladen werden"
            action={
              <Button size="sm" variant="outline">
                Erneut versuchen
              </Button>
            }
          />
        </div>
      </Demo>

      <Demo name="EmptyState">
        <EmptyState
          icon={FileText}
          title="Noch keine Einträge"
          description="Was hier fehlt und was die Person tun kann."
          action={<Button variant="outline">Aktion</Button>}
        />
      </Demo>

      <Demo name="BottomActions">
        <p className="text-muted-foreground">Sticks to the bottom of the screen, see below.</p>
      </Demo>
      <BottomActions>
        <Button size="lg">
          <Plus aria-hidden="true" />
          Einsatz festhalten
        </Button>
      </BottomActions>
    </>
  );
}

function Demo({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="mt-6 flex flex-col gap-3">
      <h2 className="font-mono text-sm text-muted-foreground">{name}</h2>
      {children}
    </section>
  );
}

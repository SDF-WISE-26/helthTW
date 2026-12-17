import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ListRow } from "@/components/patterns/list-row";
import { Section } from "@/components/patterns/section";
import { CardFooterLink, SectionCard } from "@/components/patterns/section-card";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { incidentsContent } from "@/content/incidents";
import { ContactCard } from "@/features/info/contacts/contact-card";
import { categoryContacts, content as infoContent } from "@/features/info/content";
import { itemLink } from "@/features/info/items/item-link";
import { talkSource } from "./talk-source";

const content = incidentsContent.detail.talk;

// "Wann reden?": when to get support, from the article, and who to call. The crisis numbers are
// also behind "Hilfe" in the header on every screen.
export function IncidentTalk() {
  const contacts = talkSource.contactIds.flatMap(
    (id) => infoContent.contacts.find((contact) => contact.id === id) ?? [],
  );
  const group = infoContent.categories.find((category) => category.id === talkSource.categoryId);

  return (
    <Section title={content.title}>
      <p>{content.lead}</p>
      <SectionCard
        footer={<CardFooterLink {...itemLink(talkSource.itemId)}>{content.article}</CardFooterLink>}
      >
        {content.points.map((point) => (
          <ListRow key={point} title={point} />
        ))}
      </SectionCard>
      <StatusBanner tone="watch" title={content.crisis} />
      {contacts.map((contact) => (
        <ContactCard key={contact.id} contact={contact} size="sm" />
      ))}
      {group && (
        <Button asChild variant="link" size="sm" className="self-start">
          <Link to="/info/contacts/$category" params={{ category: group.id }}>
            {content.allContacts(group.label, categoryContacts(group.id).length)}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      )}
    </Section>
  );
}

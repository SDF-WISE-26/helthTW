import { Link } from "@tanstack/react-router";
import { ArrowRight, LifeBuoy } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { incidentsContent } from "@/content/incidents";
import { ContactCard } from "@/features/info/contacts/contact-card";
import { categoryContacts, content as infoContent } from "@/features/info/content";
import { itemLink } from "@/features/info/items/item-link";
import { talkSource } from "./talk-source";

const content = incidentsContent.detail.talk;

// Like the link on the home card: a full-width row, text and arrow apart.
const rowLink =
  "flex min-h-tap-min items-center justify-between gap-3 rounded-lg text-small font-semibold text-primary outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

// "Wann reden?": when to get support, from the article, and who to call. The crisis numbers are
// also behind "Hilfe" in the header on every screen.
export function IncidentTalk() {
  const contacts = talkSource.contactIds.flatMap(
    (id) => infoContent.contacts.find((contact) => contact.id === id) ?? [],
  );
  const group = infoContent.categories.find((category) => category.id === talkSource.categoryId);

  return (
    <section aria-labelledby="incident-talk-title" className="mt-3 flex flex-col gap-3">
      <h2 id="incident-talk-title" className="text-heading">
        {content.title}
      </h2>
      <p className="text-body">{content.lead}</p>
      <ul className="rounded-xl border bg-card px-4 py-1">
        {content.points.map((point) => (
          <li key={point} className="flex gap-3 py-2.5 text-body not-last:border-b">
            <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-primary" />
            {point}
          </li>
        ))}
      </ul>
      {/* A note, not role="alert": it is part of the page, nothing happened that must be announced. */}
      <Alert role="note">
        <LifeBuoy />
        {/* The size on an inner element: cn would drop text-small next to the description's text-sm. */}
        <AlertDescription className="text-foreground">
          <p className="text-small">{content.crisis}</p>
        </AlertDescription>
      </Alert>
      <Link {...itemLink(talkSource.itemId)} className={rowLink}>
        {content.article}
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
      </Link>
      {contacts.map((contact) => (
        <ContactCard key={contact.id} contact={contact} size="sm" />
      ))}
      {group && (
        <Link to="/info/contacts/$category" params={{ category: group.id }} className={rowLink}>
          {content.allContacts(group.label, categoryContacts(group.id).length)}
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      )}
    </section>
  );
}

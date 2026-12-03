import type { MaterialSelection } from "@helthtw/shared/chat";
import { ContactCard } from "@/features/info/contacts/contact-card";
import { content } from "@/features/info/content";
import { SectionCard } from "@/components/patterns/section-card";
import { ItemRow } from "@/features/info/items/item-card.tsx";

const byId = <T extends { id: string }>(list: T[], ids: string[]) =>
  ids.flatMap((id) => list.find((entry) => entry.id === id) ?? []);

// The content and contacts that the model picked, ids that don't exist are skipped
export function ChatMaterial({ selection }: { selection: MaterialSelection }) {
  const items = byId(content.items, selection.itemIds);
  const contacts = byId(content.contacts, selection.contactIds);

  return (
    <div className="flex w-4/5 flex-col gap-2">
      {items.length > 0 && (
        <SectionCard>
          {items.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
        </SectionCard>
      )}
      {contacts.map((contact) => (
        <ContactCard key={contact.id} contact={contact} size="sm" />
      ))}
    </div>
  );
}

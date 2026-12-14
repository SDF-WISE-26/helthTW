import { Search } from "lucide-react";
import { Section } from "@/components/patterns/section";
import { Button } from "@/components/ui/button";
import { ContactCard } from "../contacts/contact-card";
import { ContactGroupList } from "../contacts/contact-group-list";
import { ItemList } from "../items/item-list";
import { ofType, searchInfo, searchTypes, suggestedTags, typeLabel, typesIn } from "./search";
import type { SearchType } from "./search";
import { TypeFilter } from "./type-filter";

// Field focused, nothing typed yet: a few plain text suggestions, tapping one searches for it.
export function SearchSuggestions({ onPick }: { onPick: (query: string) => void }) {
  return (
    <ul
      aria-label="Vorschläge"
      // The tap must not take the focus from the field: that would end the search and
      // remove the suggestions before the tap lands.
      onMouseDown={(event) => event.preventDefault()}
      className="flex flex-col divide-y divide-border/60"
    >
      {suggestedTags.map((tag) => (
        <li key={tag.id}>
          <button
            type="button"
            onClick={() => onPick(tag.label)}
            className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 transition-transform active:scale-[0.98]"
          >
            <Search aria-hidden="true" className="size-5 text-muted-foreground" />
            {tag.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

// While typing: the results, filters only once there is more than one type to tell apart.
export function SearchResults({
  query,
  type,
  onType,
}: {
  query: string;
  type?: SearchType;
  onType: (type?: SearchType) => void;
}) {
  const all = searchInfo(query);
  const { items, contacts } = ofType(all, type);
  const present = typesIn(all);
  // A chosen type stays, even when the new query has none of it, so it can be undone.
  const types = searchTypes.filter((t) => present.includes(t) || t === type);
  // Also with nothing found at all, so a chosen type never filters unseen.
  const filter = (types.length > 1 || type) && (
    <TypeFilter types={types} value={type} onChange={onType} />
  );

  if (present.length === 0) {
    return (
      <>
        {filter}
        <Section title={`Nichts gefunden zu „${query.trim()}“`}>
          <p className="text-muted-foreground">
            Versuch ein anderes Wort, oder wende dich direkt an eine dieser Stellen.
          </p>
          <ContactGroupList />
        </Section>
      </>
    );
  }

  return (
    <>
      {filter}

      {items.length + contacts.length === 0 && type && (
        <Section title={`Keine ${typeLabel(type)} zu „${query.trim()}“`}>
          <Button variant="outline" className="self-start" onClick={() => onType(undefined)}>
            In allen suchen
          </Button>
        </Section>
      )}

      {items.length > 0 && (
        <Section title={type ? typeLabel(type) : "Beiträge"}>
          <ItemList items={items} />
        </Section>
      )}

      {contacts.length > 0 && (
        <Section title="Kontakte">
          {contacts.map((contact) => (
            <ContactCard key={contact.id} contact={contact} />
          ))}
        </Section>
      )}
    </>
  );
}

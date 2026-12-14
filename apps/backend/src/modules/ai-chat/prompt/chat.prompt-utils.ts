import type { Profession } from "@helthtw/shared/accounts";
import type { ChatCatalog } from "@helthtw/shared/chat";
import { SYSTEM_PROMPT } from "./chat.system-prompt";

const professionLabels = {
  first_responder: "Ersthelfer/in",
  emergency_medical_services: "Rettungsdienst",
  fire_service: "Feuerwehr",
  police: "Polizei",
  civil_protection: "Katastrophenschutz",
  armed_forces: "Bundeswehr",
} satisfies Record<Exclude<Profession, "other">, string>;

// One line per entry: line breaks from the catalog must not start new sections in the prompt.
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

const line = (id: string, fields: [label: string, value: string | undefined][]) =>
  `- ${id} | ${fields
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${oneLine(value!)}`)
    .join(" | ")}`;

const listOrNone = (lines: string[]) => (lines.length ? lines.join("\n") : "(keine Einträge)");

export function renderItems(catalog: ChatCatalog) {
  return listOrNone(
    catalog.items.map((item) =>
      line(item.id, [
        ["Titel", item.title],
        ["Tags", item.tags.join(", ")],
        ["Summary", item.summary],
      ]),
    ),
  );
}

export function renderContacts(catalog: ChatCatalog) {
  return listOrNone(
    catalog.contacts.map((contact) =>
      line(contact.id, [
        ["Name", contact.name],
        ["Kategorie", contact.category],
        ["Zielgruppe", contact.audience],
        ["Tags", contact.tags.join(", ")],
        ["Beschreibung", contact.description],
      ]),
    ),
  );
}

export function renderProfession(profession: Profession | null) {
  if (!profession || profession === "other") {
    return "Du weißt nicht, in welchem Bereich die Person tätig ist. Geh von keiner bestimmten Organisation aus. Wenn es für das Gespräch wichtig ist, frag behutsam nach.";
  }
  return `Die Person ist in diesem Bereich tätig: ${professionLabels[profession]}. Beziehe Nachfragen und Beispiele auf diesen Bereich. Sprich keine Abläufe, Strukturen oder Angebote anderer Organisationen an, die für sie nicht gelten. Die Regeln zu Krisen und Grenzfragen gelten unabhängig vom Bereich.`;
}

// The system prompt with the person's profession and the content catalog that the model may pick from
export function buildSystemPrompt(catalog: ChatCatalog, profession: Profession | null = "other") {
  return SYSTEM_PROMPT.replace("{{PROFESSION}}", () => renderProfession(profession))
    .replace("{{INFO_ITEMS}}", () => renderItems(catalog))
    .replace("{{CONTACTS}}", () => renderContacts(catalog));
}

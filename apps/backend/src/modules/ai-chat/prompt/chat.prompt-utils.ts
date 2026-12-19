import { professionLabels, type Profession } from "@helthtw/shared/accounts";
import type { ChatCatalog } from "@helthtw/shared/chat";
import { SYSTEM_PROMPT } from "./chat.system-prompt";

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

type AttachedIncident = {
  date: string;
  time: string | null;
  note: string | null;
  closedAt: string | null;
};

const dayInBerlin = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" });
const longDate = new Intl.DateTimeFormat("de-DE", { dateStyle: "full", timeZone: "UTC" });
const relativeDay = new Intl.RelativeTimeFormat("de-DE", { numeric: "auto" });

function daysAgo(date: string) {
  const days = (Date.parse(date) - Date.parse(dayInBerlin.format(new Date()))) / 86_400_000;
  return relativeDay.format(Math.min(days, 0), "day");
}

// Repeats rules from section 7 next to the incident: in the long prompt alone they get lost.
const INCIDENT_HINT =
  "Hinweis der App: nur Hintergrund, kein Anlass für show_material. Material nur, wenn die Person in ihrer Nachricht selbst etwas fragt, um Hilfe bittet oder etwas schildert, wozu es Material gibt. Schreibt die Person, dass etwas daraus vorbei ist, gilt es als vorbei und ist keine Krise.";

// An incident attached to a message, as section 7 of the prompt describes it. Undefined: deleted.
export function renderIncident(incident: AttachedIncident | undefined) {
  const lines = incident
    ? [
        `Datum: ${longDate.format(new Date(incident.date))} (${daysAgo(incident.date)})`,
        incident.time && `Uhrzeit: ${incident.time} Uhr`,
        `Status: ${incident.closedAt ? "abgeschlossen" : "aktiv"}`,
        `Notiz der Person: ${incident.note ? oneLine(incident.note) : "(keine)"}`,
        INCIDENT_HINT,
      ].filter(Boolean)
    : ["Dieser Einsatz wurde gelöscht."];
  return ["<einsatz>", ...lines, "</einsatz>"].join("\n");
}

// The system prompt with the person's profession and the content catalog that the model may pick from
export function buildSystemPrompt(catalog: ChatCatalog, profession: Profession | null = "other") {
  return SYSTEM_PROMPT.replace("{{PROFESSION}}", () => renderProfession(profession))
    .replace("{{INFO_ITEMS}}", () => renderItems(catalog))
    .replace("{{CONTACTS}}", () => renderContacts(catalog));
}

import type { Profession } from "@helthtw/shared/accounts";
import { content } from "@/features/info/content";

// Around the clock and for everyone.
const fallback = "telefonseelsorge";

const byProfession: Partial<Record<Profession, string>> = {
  emergency_medical_services: "netzwerk-psnv",
  fire_service: "ent-berliner-feuerwehr",
  police: "polizei-berlin-psychosozialer-dienst",
};

// The police number is only answered Mon-Fri, 8-18.
const isOfficeHours = (now: Date) =>
  now.getDay() >= 1 && now.getDay() <= 5 && now.getHours() >= 8 && now.getHours() < 18;

// The one contact to call when the level is "reach".
export function suggestedContact(profession: Profession | null | undefined, now = new Date()) {
  const id =
    profession === "police" && !isOfficeHours(now)
      ? fallback
      : ((profession && byProfession[profession]) ?? fallback);
  return content.contacts.find((contact) => contact.id === id);
}

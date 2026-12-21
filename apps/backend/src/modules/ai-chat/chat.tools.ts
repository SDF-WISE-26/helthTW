import { tool } from "ai";
import {
  type BoundaryCategory,
  type BoundarySignal,
  chatBoundaries,
  type CrisisCategory,
  type CrisisSignal,
  type MaterialSelection,
  showBoundaryInputSchema,
  showCrisisInputSchema,
  showMaterialInputSchema,
} from "@helthtw/shared/chat";
import type { ChatCatalog } from "@helthtw/shared/chat";
import type { SafetyEventInput } from "../safety-log/safety-log.schema";
import { logSafetyEvent } from "../safety-log/safety-log.service";

const MAX_PER_KIND = 3;

// the llm returns a list of items and contacts that it thinks might be suitable
// this function makes sure that no IDs that the LLM picked are hallucinated and max item amounts are enforced
const pick = (ids: string[], known: Set<string>) =>
  [...new Set(ids)].filter((id) => known.has(id)).slice(0, MAX_PER_KIND);

type Layer = SafetyEventInput["layer"];

// The fixed responses, shared by the LLM's tools and the safety check that runs before the LLM.
export async function showCrisis(
  accountId: string,
  category: CrisisCategory,
  layer: Layer,
): Promise<CrisisSignal> {
  try {
    await logSafetyEvent({
      accountId,
      ruleName: "crisis_detection",
      result: "fixed_response_shown",
      category,
      layer,
    });
  } catch (error) {
    console.error("Logging the crisis event failed:", error);
  }
  return { crisis: true };
}

export async function showBoundary(
  accountId: string,
  category: BoundaryCategory,
  layer: Layer,
): Promise<BoundarySignal> {
  try {
    await logSafetyEvent({
      accountId,
      ruleName: "personal_medical_advice",
      result: "fixed_response_shown",
      category,
      layer,
    });
  } catch (error) {
    console.error("Logging the boundary event failed:", error);
  }
  const { messages, contactIds } = chatBoundaries[category];
  // A random variant, so a repeated question doesn't always get the same words.
  const message = messages[Math.floor(Math.random() * messages.length)];
  return { boundary: category, message, contactIds: [...contactIds] };
}

// The tools that the LLM uses to pick content - common AI sdk approach
export function createChatTools(catalog: ChatCatalog, accountId: string) {
  const itemIds = new Set(catalog.items.map((item) => item.id));
  const contactIds = new Set(catalog.contacts.map((contact) => contact.id));

  return {
    show_material: tool({
      description:
        "Zeigt der Person passendes Infomaterial und/oder Kontakte aus Abschnitt 8 an. Nur IDs aus Abschnitt 8 verwenden, insgesamt mindestens eine.",
      inputSchema: showMaterialInputSchema,
      execute: async ({ item_ids, contact_ids }): Promise<MaterialSelection> => ({
        itemIds: pick(item_ids, itemIds),
        contactIds: pick(contact_ids, contactIds),
      }),
    }),
    show_crisis: tool({
      description:
        "Öffnet sofort den Krisenbildschirm der App. Nur bei eindeutigen Hinweisen auf eine akute Krise nach Abschnitt 2, nicht bei mehrdeutigen Aussagen (dann nachfragen). Kein Text dazu, kein anderes Tool.",
      inputSchema: showCrisisInputSchema,
      execute: ({ category }) => showCrisis(accountId, category, "llm"),
    }),
    show_boundary: tool({
      description:
        "Zeigt der Person eine feste Antwort mit passenden Kontakten, wenn sie nach einer Diagnose, Medikamenten oder einer Therapie für sich selbst fragt (Abschnitt 4). Nur wenn die Person danach fragt oder darum bittet, nicht wenn sie nur beschreibt, wie es ihr geht, und nicht bei allgemeinen Wissensfragen. Kein Text dazu, kein anderes Tool.",
      inputSchema: showBoundaryInputSchema,
      execute: ({ category }) => showBoundary(accountId, category, "llm"),
    }),
  };
}

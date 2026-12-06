import { z } from "zod";

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const text = z.string().trim().min(1);
const tags = z.array(id).default([]);

export const chatCatalogSchema = z.object({
  items: z.array(
    z.object({
      id,
      title: text,
      summary: text,
      tags,
    }),
  ),
  contacts: z.array(
    z.object({
      id,
      name: text,
      category: text,
      audience: text.optional(),
      description: text.optional(),
      tags,
    }),
  ),
});

// Input is what the frontend sends, output what the backend gets after parsing (tags filled in).
export type ChatCatalogInput = z.input<typeof chatCatalogSchema>;
export type ChatCatalog = z.output<typeof chatCatalogSchema>;

// What the model sends when it calls show_material. The reply is shown in the chat as its message.
export const showMaterialInputSchema = z.object({
  reply: z
    .string()
    .describe(
      "Deine Antwort an die Person: erst einfühlsam auf ihre Nachricht eingehen, dann das Material ankündigen, ohne seinen Inhalt wiederzugeben.",
    ),
  item_ids: z.array(z.string()).default([]).describe("0–3 IDs aus 'Infomaterial'"),
  contact_ids: z.array(z.string()).default([]).describe("0–3 IDs aus 'Kontakte'"),
});

// The ids the backend kept: only known ones, see chat.tools.ts.
export type MaterialSelection = { itemIds: string[]; contactIds: string[] };

// What the model sends when it calls show_crisis. The category is logged as safety event
export const crisisCategories = [
  "suicidal_tendency",
  "self_harm",
  "danger_to_others",
  "acute_emergency",
] as const;

export const showCrisisInputSchema = z.object({
  category: z
    .enum(crisisCategories)
    .describe("Die Krisenkategorie aus Abschnitt 2, die am besten passt"),
});

// The frontend opens the crisis screen when it gets this.
export type CrisisSignal = { crisis: true };

// Questions about the person's own case that the chat must not answer.
export const boundaryCategories = ["diagnosis", "medication", "therapy"] as const;
export type BoundaryCategory = (typeof boundaryCategories)[number];

// What the model sends when it calls show_boundary.
export const showBoundaryInputSchema = z.object({
  category: z
    .enum(boundaryCategories)
    .describe("Die Kategorie aus Abschnitt 4, die am besten zur Frage der Person passt"),
});

export { chatBoundaries } from "./boundaries";

// The fixed reply the backend picked. It is saved with the tool call
export type BoundarySignal = {
  boundary: BoundaryCategory;
  message: string;
  contactIds: string[];
};

// Input and output of the chat tools, as tool parts of the messages carry them.
export type ChatTools = {
  show_material: { input: z.output<typeof showMaterialInputSchema>; output: MaterialSelection };
  show_crisis: { input: z.output<typeof showCrisisInputSchema>; output: CrisisSignal };
  show_boundary: { input: z.output<typeof showBoundaryInputSchema>; output: BoundarySignal };
};

// The voice history travels inside the token, which the LiveKit client sends as a URL parameter.
export const VOICE_HISTORY_MAX_MESSAGES = 4;
export const VOICE_HISTORY_MAX_CHARS = 500;

export const conversationMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(VOICE_HISTORY_MAX_CHARS),
});

export type ConversationMessage = z.infer<typeof conversationMessageSchema>;

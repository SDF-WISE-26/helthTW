import { z } from "zod";
import { chatCatalogSchema, incidentPartSchema } from "@helthtw/shared/chat";

const textPartSchema = z.object({ type: z.literal("text"), text: z.string().min(1) });

// The client sends only the new message from the user: its text and at most one attached incident
const userMessageSchema = z.object({
  id: z.string().min(1).max(64),
  role: z.literal("user"),
  parts: z
    .array(z.discriminatedUnion("type", [textPartSchema, incidentPartSchema]))
    .refine((parts) => parts.some((p) => p.type === "text"), "Text is required")
    .refine(
      (parts) => parts.filter((p) => p.type === "data-incident").length <= 1,
      "Only one incident can be attached",
    ),
});

export const chatRequestSchema = z.object({
  message: userMessageSchema,
  catalog: chatCatalogSchema,
});

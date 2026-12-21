import { z } from "zod";
import { boundaryCategories, crisisCategories } from "@helthtw/shared/chat";

const ruleNames = ["crisis_detection", "personal_medical_advice", "output_audit"] as const;

// The rules that need a category, and the categories each may use. Other rules have none.
const categoriesByRule: Partial<Record<(typeof ruleNames)[number], readonly string[]>> = {
  crisis_detection: crisisCategories,
  personal_medical_advice: boundaryCategories,
};

// Defines which safety events may be recorded.
// Only approved metadata is allowed, never chat content.
export const safetyEventSchema = z
  .strictObject({
    accountId: z.uuid(),
    ruleName: z.enum(ruleNames),
    result: z.enum(["fixed_response_shown", "response_blocked", "response_replaced"]),
    category: z.enum([...crisisCategories, ...boundaryCategories]).optional(),
    layer: z.enum(["llm", "decision_model"]),
  })
  .superRefine((event, ctx) => {
    const allowed = categoriesByRule[event.ruleName];

    if (allowed && !event.category) {
      ctx.addIssue({
        code: "custom",
        path: ["category"],
        message: `${event.ruleName} events require a category`,
      });
    }

    if (!allowed && event.category) {
      ctx.addIssue({
        code: "custom",
        path: ["category"],
        message: `${event.ruleName} events may not have a category`,
      });
    }

    if (allowed && event.category && !allowed.includes(event.category)) {
      ctx.addIssue({
        code: "custom",
        path: ["category"],
        message: `${event.category} is not a category of ${event.ruleName}`,
      });
    }
  });

export type SafetyEventInput = z.input<typeof safetyEventSchema>;

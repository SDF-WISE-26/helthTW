import { z } from "zod";

export const professionSchema = z.enum([
  "first_responder",
  "emergency_medical_services",
  "fire_service",
  "police",
  "civil_protection",
  "armed_forces",
  "other",
]);

export const professionValues = professionSchema.options;
export type Profession = z.infer<typeof professionSchema>;

export const professionLabels = {
  first_responder: "Ersthelfer/in",
  emergency_medical_services: "Rettungsdienst",
  fire_service: "Feuerwehr",
  police: "Polizei",
  civil_protection: "Katastrophenschutz",
  armed_forces: "Bundeswehr",
  other: "Sonstige",
} satisfies Record<Profession, string>;

export const accountProfileSchema = z.object({
  profession: professionSchema.nullable(),
});

export type AccountProfile = z.infer<typeof accountProfileSchema>;

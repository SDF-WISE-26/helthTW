import { z } from "zod";

// Steps a person checks off per incident. A new type needs no schema migration, see incident data model decision.
// Steps are only created with the incident: for existing incidents, add the new type's open step with a backfill.
export const incidentStepType = z.enum(["tips"]);
export type IncidentStepType = z.infer<typeof incidentStepType>;

// Local date and time of the incident, so no time zone shifts the day.
const date = z.iso.date();
const time = z.iso.time({ precision: -1 }).nullish();
export const noteMaxLength = 2000;
// An empty note is no note.
const note = z
  .string()
  .trim()
  .max(noteMaxLength)
  .nullish()
  .transform((s) => (s === "" ? null : s));

export const createIncidentSchema = z.object({ date, time, note });

// PATCH: only the fields that were sent change. `closed` sets or clears closedAt.
export const updateIncidentSchema = z
  .object({ date: date.optional(), time, note, closed: z.boolean().optional() })
  .refine((body) => Object.values(body).some((v) => v !== undefined), "Nothing to update");

// A step can only be checked off, there is no undo.
export const updateIncidentStepSchema = z.object({ done: z.literal(true) });

export type CreateIncident = z.input<typeof createIncidentSchema>;
export type UpdateIncident = z.input<typeof updateIncidentSchema>;

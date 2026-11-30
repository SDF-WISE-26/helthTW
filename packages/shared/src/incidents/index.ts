import { z } from "zod";

// Steps a person checks off per incident. A new type needs no migration, see incident data model decision.
export const incidentStepTypes = ["tips"] as const;
export const incidentStepType = z.enum(incidentStepTypes);
export type IncidentStepType = z.infer<typeof incidentStepType>;

// Local date and time of the incident, so no time zone shifts the day.
const date = z.iso.date();
const time = z.iso.time({ precision: -1 }).nullish();
// An empty note is no note.
const note = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((s) => (s === "" ? null : s));

export const createIncidentSchema = z.object({ date, time, note });

// PATCH: only the fields that were sent change. `closed` sets or clears closedAt.
export const updateIncidentSchema = z
  .object({ date: date.optional(), time, note, closed: z.boolean().optional() })
  .refine((body) => Object.values(body).some((v) => v !== undefined), "Nothing to update");

export type CreateIncident = z.input<typeof createIncidentSchema>;
export type UpdateIncident = z.input<typeof updateIncidentSchema>;

export type IncidentStep = { type: IncidentStepType; doneAt: string | null };

export type Incident = {
  id: number;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM
  note: string | null;
  closedAt: string | null;
  createdAt: string;
  steps: IncidentStep[];
};

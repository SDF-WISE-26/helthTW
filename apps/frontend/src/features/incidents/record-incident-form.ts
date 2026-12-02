import { createIncidentSchema, type CreateIncident } from "@helthtw/shared/incidents";
import { format } from "date-fns";
import { z } from "zod";
import { incidentsContent as content } from "@/content/incidents";

// Today on the device, as YYYY-MM-DD. Local, so late at night it is still today.
export const localToday = () => format(new Date(), "yyyy-MM-dd");

const { note } = createIncidentSchema.shape;

// "now" ignores the hidden date and time fields. "other" checks them like the API,
// plus German messages and no future dates, an incident has happened.
export const recordIncidentSchema = z.discriminatedUnion("when", [
  z.object({ when: z.literal("now"), date: z.string(), time: z.string(), note }),
  z.object({
    when: z.literal("other"),
    date: z.iso
      .date({ error: content.form.invalidDate })
      .refine((date) => date <= localToday(), content.form.futureDate),
    time: z.union([z.literal("").transform(() => null), createIncidentSchema.shape.time], {
      error: content.form.invalidTime,
    }),
    note,
  }),
]);

export type RecordIncidentInput = z.input<typeof recordIncidentSchema>;
export type RecordIncidentOutput = z.output<typeof recordIncidentSchema>;

// What the API gets. "now" is date and time on the device at saving, never the server's (UTC).
export function toIncident(values: RecordIncidentOutput): CreateIncident {
  if (values.when === "other") return { date: values.date, time: values.time, note: values.note };
  const now = new Date();
  return { date: format(now, "yyyy-MM-dd"), time: format(now, "HH:mm"), note: values.note };
}

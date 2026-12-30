import { createIncidentSchema, type CreateIncident } from "@helthtw/shared/incidents";
import { format } from "date-fns";
import type { BaseSyntheticEvent } from "react";
import { z } from "zod";
import { incidentsContent as content } from "@/content/incidents";

// Local date and time on the device, as the API wants them: YYYY-MM-DD and HH:MM.
const isoDate = (date: Date) => format(date, "yyyy-MM-dd");
const isoTime = (date: Date) => format(date, "HH:mm");

// Today on the device. Local, so late at night it is still today.
export const localToday = () => isoDate(new Date());

const { note } = createIncidentSchema.shape;

// "now" ignores the hidden date and time fields. "other" checks them like the API,
// plus German messages and nothing in the future, an incident has happened.
export const recordIncidentSchema = z.discriminatedUnion("when", [
  z.object({ when: z.literal("now"), date: z.string(), time: z.string(), note }),
  z
    .object({
      when: z.literal("other"),
      date: z.iso
        .date({ error: content.form.invalidDate })
        .refine((date) => date <= localToday(), content.form.futureDate),
      // HH:MM like the API. The message sits on the time check itself:
      // on the union it would not reach the form, the English one of the failed branch would.
      time: z.union([
        z.literal("").transform(() => null),
        z.iso.time({ precision: -1, error: content.form.invalidTime }),
      ]),
      note,
    })
    // Today at a later time is in the future too, e.g. last night's 22:30 with the date left on today.
    .refine(
      ({ date, time }) => {
        const now = new Date();
        return !time || date !== isoDate(now) || time <= isoTime(now);
      },
      // Only once date and time are valid on their own, else "14:30:00" would also read as future.
      {
        message: content.form.futureTime,
        path: ["time"],
        when: ({ issues }) => issues.length === 0,
      },
    ),
]);

export type RecordIncidentInput = z.input<typeof recordIncidentSchema>;
export type RecordIncidentOutput = z.output<typeof recordIncidentSchema>;

// What the API gets. "now" is date and time on the device at saving, never the server's (UTC).
// One Date for both, so around midnight they cannot fall on different days.
export function toIncident(values: RecordIncidentOutput): CreateIncident {
  if (values.when === "other") return { date: values.date, time: values.time, note: values.note };
  const now = new Date();
  return { date: isoDate(now), time: isoTime(now), note: values.note };
}

// A half-typed time ("14:--") reads as "" in the browser and passes the schema, so ask the input
// itself. Takes the submit event of the form.
export function timeInputIncomplete(event?: BaseSyntheticEvent) {
  const form = event?.target as HTMLFormElement | undefined;
  const timeInput = form?.elements.namedItem("time") as HTMLInputElement | null | undefined;
  return Boolean(timeInput?.validity.badInput);
}

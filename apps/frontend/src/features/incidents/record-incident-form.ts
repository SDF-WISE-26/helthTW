import { createIncidentSchema } from "@helthtw/shared/incidents";
import { format } from "date-fns";
import { z } from "zod";
import { incidentsContent as content } from "@/content/incidents";

// Today on the device, as YYYY-MM-DD. Local, so late at night it is still today.
export const localToday = () => format(new Date(), "yyyy-MM-dd");

// The API schema plus what the form needs: German messages, no future dates, empty time is no time.
export const recordIncidentSchema = createIncidentSchema.extend({
  date: z.iso
    .date({ error: content.form.invalidDate })
    .refine((date) => date <= localToday(), content.form.futureDate),
  time: z.union([z.literal("").transform(() => null), createIncidentSchema.shape.time], {
    error: content.form.invalidTime,
  }),
});

export type RecordIncidentInput = z.input<typeof recordIncidentSchema>;
export type RecordIncidentOutput = z.output<typeof recordIncidentSchema>;

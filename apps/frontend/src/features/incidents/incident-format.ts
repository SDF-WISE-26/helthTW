import { differenceInCalendarDays, format, isThisYear, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import { incidentsContent } from "@/content/incidents";
import type { Incident, IncidentStep } from "./incident-queries";

const content = incidentsContent.list;

// The year only when it is not this one: "Mo., 30. November", "Mi., 10. Dezember 2025".
const withYear = (date: Date, pattern: string) =>
  format(date, isThisYear(date) ? pattern : `${pattern} yyyy`, { locale: de });

// The API sends the incident's local date (YYYY-MM-DD). parseISO reads it as local midnight,
// so no time zone shifts the day.
export const formatIncidentDate = (date: string) => formatDay(parseISO(date));

// Any day as the incident's date is shown, e.g. a day of the aftercare.
export const formatDay = (date: Date) => withYear(date, "EEE, d. MMMM");

// Below the date: the time if given, then the day of the aftercare (the incident's day is day 1),
// or for a closed incident the day it was closed on this device.
export function incidentMeta(incident: Pick<Incident, "date" | "time" | "closedAt">) {
  const status = incident.closedAt
    ? content.closedOn(withYear(new Date(incident.closedAt), "d. MMMM"))
    : content.day(differenceInCalendarDays(new Date(), parseISO(incident.date)) + 1);
  return incident.time ? `${content.time(incident.time)} · ${status}` : status;
}

// Questionnaires (#67) arrive as steps too, so they count without changes here.
export function countSteps(steps: readonly Pick<IncidentStep, "doneAt">[]) {
  return { done: steps.filter((step) => step.doneAt !== null).length, total: steps.length };
}

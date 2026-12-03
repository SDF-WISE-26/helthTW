import { differenceInCalendarDays, parseISO } from "date-fns";
import { incidentsContent } from "@/content/incidents";

// The day of the aftercare on the device, the incident's day being day 1. parseISO reads the
// stored local date as local midnight, so no time zone shifts the day. Never before day 1: a date
// after the device's today (travelled west, wrong clock) would otherwise read "Tag 0" and leave
// the phases without a current one.
export const aftercareDay = (date: string) =>
  Math.max(differenceInCalendarDays(new Date(), parseISO(date)) + 1, 1);

// The phases of the article as bars: passed ones full, the current one by its days so far
// (its last day full), later ones empty. After the last phase all are full, none is current.
export function aftercarePhases(day: number) {
  let firstDay = 1;
  return incidentsContent.detail.phases.map(({ label, lastDay }) => {
    const days = lastDay - firstDay + 1;
    const value = Math.min(Math.max(((day - firstDay + 1) / days) * 100, 0), 100);
    const current = day >= firstDay && day <= lastDay;
    firstDay = lastDay + 1;
    return { label, value, current };
  });
}

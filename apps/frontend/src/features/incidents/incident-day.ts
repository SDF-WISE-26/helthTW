import { addDays, differenceInCalendarDays, parseISO } from "date-fns";

// How many days the aftercare path shows: the plan reaches up to day 30 (questionnaire and
// article on the last day).
export const aftercareDays = 30;

// The day of the aftercare on the device, the incident's day being day 1. parseISO reads the
// stored local date as local midnight, so no time zone shifts the day. Never before day 1: a date
// after the device's today (travelled west, wrong clock) would otherwise read "Tag 0".
export const aftercareDay = (date: string) =>
  Math.max(differenceInCalendarDays(new Date(), parseISO(date)) + 1, 1);

// The calendar date of a day of the aftercare, day 1 being the incident's date.
export const aftercareDate = (date: string, day: number) => addDays(parseISO(date), day - 1);

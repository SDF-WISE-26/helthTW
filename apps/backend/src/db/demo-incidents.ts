// Example incidents to look at the list, the archive and the home card locally:
// four active, two closed, tips read on some. No notes: never realistic health data.
const examples = [
  { daysAgo: 2, time: "18:20", tipsRead: true, closedDaysAgo: null },
  { daysAgo: 7, time: null, tipsRead: false, closedDaysAgo: null },
  { daysAgo: 14, time: "07:45", tipsRead: true, closedDaysAgo: null },
  { daysAgo: 22, time: "22:10", tipsRead: false, closedDaysAgo: null },
  { daysAgo: 49, time: "03:30", tipsRead: true, closedDaysAgo: 12 },
  { daysAgo: 91, time: null, tipsRead: false, closedDaysAgo: 62 },
];

const daysBefore = (today: Date, days: number) => {
  const day = new Date(today);
  day.setDate(day.getDate() - days);
  return day;
};

// YYYY-MM-DD on this machine, like the incident date the app sends.
const localDate = (day: Date) =>
  [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

// Dated back from today, so the day of the aftercare ("Tag X") fits whenever they are added.
export function demoIncidents(today = new Date()) {
  return examples.map((example) => ({
    date: localDate(daysBefore(today, example.daysAgo)),
    time: example.time,
    closedAt: example.closedDaysAgo === null ? null : daysBefore(today, example.closedDaysAgo),
    tipsReadAt: example.tipsRead ? daysBefore(today, example.daysAgo) : null,
  }));
}

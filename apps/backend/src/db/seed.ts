import { incidentStepType } from "@helthtw/shared/incidents";
import { sql } from "drizzle-orm";
import { db } from "./index";
import { accountsTable, incidentsTable, incidentStepsTable } from "./schema";

// Test accounts. In the browser: localStorage.setItem("accountId", "<id>"), then reload.
// The first has incidents (list, archive, home card), the second none (empty states).
const withIncidents = "00000000-0000-4000-8000-000000000001";
const empty = "00000000-0000-4000-8000-000000000002";

await db.execute(sql`truncate table ${accountsTable} cascade`);

await db.insert(accountsTable).values([{ id: withIncidents }, { id: empty }]);

// Days back from today, local like the app's incident dates, so "Tag X" fits whenever this runs.
const daysAgo = (days: number) => {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return day;
};
const localDate = (day: Date) =>
  [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

// Four active, two closed, tips read on some. No notes: never realistic health data.
const incidents = [
  { days: 2, time: "18:20", tipsRead: true },
  { days: 7, time: null, tipsRead: false },
  { days: 14, time: "07:45", tipsRead: true },
  { days: 22, time: "22:10", tipsRead: false },
  { days: 49, time: "03:30", tipsRead: true, closedDaysAgo: 12 },
  { days: 91, time: null, tipsRead: false, closedDaysAgo: 62 },
];

for (const incident of incidents) {
  const [row] = await db
    .insert(incidentsTable)
    .values({
      accountId: withIncidents,
      date: localDate(daysAgo(incident.days)),
      time: incident.time,
      closedAt: incident.closedDaysAgo ? daysAgo(incident.closedDaysAgo) : null,
    })
    .returning({ id: incidentsTable.id });
  // Every step type starts open, like a newly recorded incident.
  await db.insert(incidentStepsTable).values(
    incidentStepType.options.map((type) => ({
      incidentId: row.id,
      type,
      doneAt: type === "tips" && incident.tipsRead ? daysAgo(incident.days) : null,
    })),
  );
}

console.log("Seeded database");
await db.$client.end();

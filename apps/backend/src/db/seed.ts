import { incidentStepType } from "@helthtw/shared/incidents";
import { demoIncidents } from "./demo-incidents";
import { db } from "./index";
import { accountsTable, incidentsTable, incidentStepsTable } from "./schema";

// Local only: adds example data to every account in the database and deletes nothing.
// The browser's account exists once the app was opened. Each run adds the examples again.
// For examples of another area, add a function like addIncidents and call it in the loop below.

async function addIncidents(accountId: string) {
  for (const incident of demoIncidents()) {
    const [row] = await db
      .insert(incidentsTable)
      .values({ accountId, date: incident.date, time: incident.time, closedAt: incident.closedAt })
      .returning({ id: incidentsTable.id });
    // Every step type, like a newly recorded incident; "tips" done on some.
    await db.insert(incidentStepsTable).values(
      incidentStepType.options.map((type) => ({
        incidentId: row.id,
        type,
        doneAt: type === "tips" ? incident.tipsReadAt : null,
      })),
    );
  }
}

const accounts = await db.select({ id: accountsTable.id }).from(accountsTable);
for (const account of accounts) {
  await addIncidents(account.id);
}

console.log(`Added example data to ${accounts.length} account(s)`);
await db.$client.end();

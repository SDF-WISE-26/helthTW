import { incidentStepType } from "@helthtw/shared/incidents";
import { demoIncidents } from "./demo-incidents";
import { db } from "./index";
import { accountsTable, incidentsTable, incidentStepsTable } from "./schema";

// Local only: adds the example incidents to every account in the database and deletes nothing.
// The browser's account exists once the app was opened. Each run adds them again.
const accounts = await db.select({ id: accountsTable.id }).from(accountsTable);

for (const account of accounts) {
  for (const incident of demoIncidents()) {
    const [row] = await db
      .insert(incidentsTable)
      .values({
        accountId: account.id,
        date: incident.date,
        time: incident.time,
        closedAt: incident.closedAt,
      })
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

console.log(`Added example incidents to ${accounts.length} account(s)`);
await db.$client.end();

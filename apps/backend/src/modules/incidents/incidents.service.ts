import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type {
  Incident,
  IncidentStepType,
  createIncidentSchema,
  updateIncidentSchema,
} from "@helthtw/shared/incidents";
import type { z } from "zod";
import { db } from "../../db";
import { incidentStepsTable, incidentsTable } from "../../db/schema";
import { ApiError } from "../../lib/errors";

type IncidentRow = typeof incidentsTable.$inferSelect;
type StepRow = typeof incidentStepsTable.$inferSelect;

// Every incident starts with these steps open.
const INITIAL_STEPS: IncidentStepType[] = ["tips"];

const notFound = () => new ApiError(404, "not_found", "Incident not found");

// Postgres returns time as HH:MM:SS, the API speaks HH:MM.
const toIncident = (row: IncidentRow, steps: StepRow[]): Incident => ({
  id: row.id,
  date: row.date,
  time: row.time?.slice(0, 5) ?? null,
  note: row.note,
  closedAt: row.closedAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  steps: steps
    .filter((s) => s.incidentId === row.id)
    .map((s) => ({ type: s.type as IncidentStepType, doneAt: s.doneAt?.toISOString() ?? null })),
});

const ownIncident = (accountId: string, id: number) =>
  and(eq(incidentsTable.id, id), eq(incidentsTable.accountId, accountId));

const loadSteps = (incidentIds: number[]) =>
  incidentIds.length === 0
    ? Promise.resolve([])
    : db
        .select()
        .from(incidentStepsTable)
        .where(inArray(incidentStepsTable.incidentId, incidentIds))
        .orderBy(asc(incidentStepsTable.id));

// Active first, then newest first. An incident without time counts as earlier that day.
export async function listIncidents(accountId: string): Promise<Incident[]> {
  const rows = await db
    .select()
    .from(incidentsTable)
    .where(eq(incidentsTable.accountId, accountId))
    .orderBy(
      sql`${incidentsTable.closedAt} is not null`,
      desc(incidentsTable.date),
      sql`${incidentsTable.time} desc nulls last`,
      desc(incidentsTable.createdAt),
    );
  const steps = await loadSteps(rows.map((r) => r.id));
  return rows.map((row) => toIncident(row, steps));
}

export async function getIncident(accountId: string, id: number): Promise<Incident> {
  const [row] = await db.select().from(incidentsTable).where(ownIncident(accountId, id));
  if (!row) throw notFound();
  return toIncident(row, await loadSteps([id]));
}

export async function createIncident(
  accountId: string,
  input: z.output<typeof createIncidentSchema>,
): Promise<Incident> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(incidentsTable)
      .values({ accountId, date: input.date, time: input.time, note: input.note })
      .returning();
    const steps = await tx
      .insert(incidentStepsTable)
      .values(INITIAL_STEPS.map((type) => ({ incidentId: row.id, type })))
      .returning();
    return toIncident(row, steps);
  });
}

export async function updateIncident(
  accountId: string,
  id: number,
  { closed, ...fields }: z.output<typeof updateIncidentSchema>,
): Promise<Incident> {
  // Closing twice keeps the first time, reopening clears it.
  const closedAt =
    closed === undefined
      ? undefined
      : closed
        ? sql`coalesce(${incidentsTable.closedAt}, now())`
        : null;
  const [row] = await db
    .update(incidentsTable)
    .set({ ...fields, closedAt })
    .where(ownIncident(accountId, id))
    .returning();
  if (!row) throw notFound();
  return toIncident(row, await loadSteps([id]));
}

// Steps go with it via onDelete: "cascade".
export async function deleteIncident(accountId: string, id: number) {
  const deleted = await db
    .delete(incidentsTable)
    .where(ownIncident(accountId, id))
    .returning({ id: incidentsTable.id });
  if (deleted.length === 0) throw notFound();
}

// Idempotent: a step that is already done keeps its time. There is no undo.
export async function completeStep(
  accountId: string,
  id: number,
  type: IncidentStepType,
): Promise<Incident> {
  const incident = await getIncident(accountId, id);
  const step = incident.steps.find((s) => s.type === type);
  if (!step) throw new ApiError(404, "not_found", "Step not found");
  if (step.doneAt) return incident;

  await db
    .update(incidentStepsTable)
    .set({ doneAt: sql`now()` })
    .where(
      and(
        eq(incidentStepsTable.incidentId, id),
        eq(incidentStepsTable.type, type),
        isNull(incidentStepsTable.doneAt),
      ),
    );
  return getIncident(accountId, id);
}

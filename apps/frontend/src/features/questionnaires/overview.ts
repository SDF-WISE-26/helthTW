// View model for the signed-in person's schedule. Times are Unix milliseconds.
export type CheckIn = {
  scheduledId: number;
  questionnaireId: string;
  incidentId: number;
  dueAt: number;
  response: { createdAt: number; score: number | null } | null;
};

export function overview(items: readonly CheckIn[], now: number, incidentId?: number) {
  const relevant = items.filter(
    (item) => incidentId === undefined || item.incidentId === incidentId,
  );
  const latest = relevant.reduce<CheckIn["response"]>(
    (last, { response }) =>
      response && (!last || response.createdAt > last.createdAt) ? response : last,
    null,
  );
  const rows = relevant
    .filter((item) => incidentId !== undefined || !item.response)
    .sort((a, b) => a.dueAt - b.dueAt)
    .map((item) => ({
      item,
      status: item.response
        ? ("completed" as const)
        : item.dueAt <= now
          ? ("due" as const)
          : ("open" as const),
    }));
  return { rows, latest };
}

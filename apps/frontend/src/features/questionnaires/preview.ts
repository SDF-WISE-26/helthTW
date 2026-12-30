import type { CheckIn } from "./overview";

// Only for local UI development until #140 provides account schedules.
export function previewSchedule(now: number): CheckIn[] {
  const day = 86_400_000;
  const base = { questionnaireId: "isi", incidentId: 1, response: null };
  return [
    {
      ...base,
      scheduledId: 1,
      dueAt: now - 2 * day,
      response: { createdAt: now - day, score: 12 },
    },
    { ...base, scheduledId: 2, dueAt: now - 3600000 },
    { ...base, scheduledId: 3, dueAt: now + day },
    { ...base, scheduledId: 4, incidentId: 2, dueAt: now + 2 * day },
  ];
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { incidentsContent as content } from "../../content/incidents";
import { countSteps, formatIncidentDate, incidentMeta } from "./incident-format";

// Tests run from the repo root, which does not know the frontend's "@/" alias.
vi.mock("@/content/incidents", () => import("../../content/incidents"));

// Device time fixed at 2 Dec 2026, 14:30 local, in a zone west of UTC:
// there, reading "2026-11-30" as UTC midnight would show 29 November.
beforeEach(() => {
  vi.stubEnv("TZ", "America/New_York");
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 14, 30));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("formatIncidentDate", () => {
  it("shows weekday, day and month of the stored date", () => {
    expect(formatIncidentDate("2026-11-30")).toBe("Mo., 30. November");
  });

  it("adds the year only for another year", () => {
    expect(formatIncidentDate("2025-12-10")).toBe("Mi., 10. Dezember 2025");
  });
});

describe("incidentMeta", () => {
  it("shows time and day of the aftercare, the incident's day being day 1", () => {
    expect(incidentMeta({ date: "2026-11-30", time: "18:20", closedAt: null })).toBe(
      "18:20 Uhr · Tag 3",
    );
  });

  it("is day 1 on the day of the incident and leaves out a missing time", () => {
    expect(incidentMeta({ date: "2026-12-02", time: null, closedAt: null })).toBe("Tag 1");
  });

  it("shows when a closed incident was closed instead of the day", () => {
    expect(
      incidentMeta({ date: "2026-10-14", time: "03:30", closedAt: "2026-11-20T12:00:00.000Z" }),
    ).toBe("03:30 Uhr · abgeschlossen am 20. November");
  });

  it("takes the closing day on the device, not in UTC", () => {
    // 21 Nov 03:30 UTC is still 20 Nov, 22:30 in New York.
    expect(
      incidentMeta({ date: "2026-10-14", time: null, closedAt: "2026-11-21T03:30:00.000Z" }),
    ).toBe("abgeschlossen am 20. November");
  });
});

describe("countSteps", () => {
  it("counts done and all steps", () => {
    expect(countSteps([{ doneAt: "2026-12-02T13:30:00.000Z" }, { doneAt: null }])).toEqual({
      done: 1,
      total: 2,
    });
  });

  it("is 0 of 0 without steps", () => {
    expect(countSteps([])).toEqual({ done: 0, total: 0 });
  });
});

describe("link to the list", () => {
  it("says how many incidents there are in all", () => {
    expect(content.list.all(6)).toBe("Alle Einsätze ansehen (6)");
  });
});

describe("unit after a count, for screen readers", () => {
  it("uses the singular for one incident and the plural otherwise", () => {
    expect(content.list.unit(1)).toBe("Einsatz");
    expect(content.list.unit(4)).toBe("Einsätze");
    expect(content.list.unit(0)).toBe("Einsätze");
  });
});

describe("progress text", () => {
  it("uses the singular for one step and the plural otherwise", () => {
    expect(content.list.progress(1, 1)).toBe("1 von 1 Schritt");
    expect(content.list.progress(1, 3)).toBe("1 von 3 Schritten");
  });
});

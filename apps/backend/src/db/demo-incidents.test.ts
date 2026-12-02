import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { demoIncidents } from "./demo-incidents";

// A zone west of UTC, where a UTC date would already be the next day in the evening.
beforeEach(() => vi.stubEnv("TZ", "America/New_York"));
afterEach(() => vi.unstubAllEnvs());

// 2 Dec 2026, 21:30 local: already 3 Dec in UTC.
const today = () => new Date(2026, 11, 2, 21, 30);

describe("demoIncidents", () => {
  it("dates the incidents back from the local today", () => {
    expect(demoIncidents(today()).map((incident) => incident.date)).toEqual([
      "2026-11-30",
      "2026-11-25",
      "2026-11-18",
      "2026-11-10",
      "2026-10-14",
      "2026-09-02",
    ]);
  });

  it("has four active and two closed incidents", () => {
    const closed = demoIncidents(today()).filter((incident) => incident.closedAt !== null);
    expect(closed.map((incident) => incident.date)).toEqual(["2026-10-14", "2026-09-02"]);
  });

  it("has the tips read on some, with and without a time", () => {
    const incidents = demoIncidents(today());
    expect(incidents.map((incident) => incident.tipsReadAt !== null)).toEqual([
      true,
      false,
      true,
      false,
      true,
      false,
    ]);
    expect(incidents.map((incident) => incident.time)).toEqual([
      "18:20",
      null,
      "07:45",
      "22:10",
      "03:30",
      null,
    ]);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { aftercareDay, aftercarePhases } from "./incident-day";

// Tests run from the repo root, which does not know the frontend's "@/" alias.
vi.mock("@/content/incidents", () => import("../../content/incidents"));

// Device time fixed at 3 Dec 2026, 08:15 local, in a zone west of UTC:
// there, reading "2026-12-01" as UTC midnight would count one day too many.
beforeEach(() => {
  vi.stubEnv("TZ", "America/New_York");
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 3, 8, 15));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("aftercareDay", () => {
  it("is day 1 on the day of the incident", () => {
    expect(aftercareDay("2026-12-03")).toBe(1);
  });

  it("counts calendar days on the device, not hours", () => {
    expect(aftercareDay("2026-12-01")).toBe(3);
  });

  // E.g. recorded just before midnight, then travelled west, or a wrong device clock.
  it("is never before day 1, even for a date after the device's today", () => {
    expect(aftercareDay("2026-12-04")).toBe(1);
  });
});

describe("aftercarePhases", () => {
  it("names the three phases of the article in order", () => {
    expect(aftercarePhases(1).map((phase) => phase.label)).toEqual([
      "Tag 1–3",
      "Woche 1–2",
      "Woche 2–4",
    ]);
  });

  it("fills the current phase by its days so far and leaves later ones empty", () => {
    const [first, second, third] = aftercarePhases(2);
    expect(first).toMatchObject({ current: true });
    expect(first!.value).toBeCloseTo((2 / 3) * 100);
    expect(second).toMatchObject({ current: false, value: 0 });
    expect(third).toMatchObject({ current: false, value: 0 });
  });

  it("fills passed phases and starts the next one on the day after", () => {
    const [first, second] = aftercarePhases(4);
    expect(first).toMatchObject({ current: false, value: 100 });
    expect(second).toMatchObject({ current: true });
    expect(second!.value).toBeCloseTo((1 / 11) * 100);
  });

  it("is still in the last phase on day 28", () => {
    expect(aftercarePhases(28).map((phase) => phase.current)).toEqual([false, false, true]);
  });

  it("fills all phases without a current one after day 28", () => {
    expect(aftercarePhases(29)).toEqual([
      { label: "Tag 1–3", value: 100, current: false },
      { label: "Woche 1–2", value: 100, current: false },
      { label: "Woche 2–4", value: 100, current: false },
    ]);
  });
});

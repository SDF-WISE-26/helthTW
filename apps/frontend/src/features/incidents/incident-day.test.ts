import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { aftercareDate, aftercareDay } from "./incident-day";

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

describe("aftercareDate", () => {
  it("is the incident's date on day 1", () => {
    expect(aftercareDate("2026-12-01", 1)).toEqual(new Date(2026, 11, 1));
  });

  it("counts on in calendar days, across the month", () => {
    expect(aftercareDate("2026-12-30", 6)).toEqual(new Date(2027, 0, 4));
  });
});

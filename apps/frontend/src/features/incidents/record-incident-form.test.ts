import { zodResolver } from "@hookform/resolvers/zod";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { incidentsContent as content } from "../../content/incidents";
import { recordIncidentSchema, toIncident } from "./record-incident-form";

// Tests run from the repo root, which does not know the frontend's "@/" alias.
vi.mock("@/content/incidents", () => import("../../content/incidents"));

// Device time fixed at 2 Dec 2026, 14:30 local. Notes are placeholders, never realistic health data.
// A zone other than UTC, since CI runs in UTC: there, device time and UTC would look the same.
beforeEach(() => {
  vi.stubEnv("TZ", "Europe/Berlin");
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 2, 14, 30));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

type Result = ReturnType<typeof recordIncidentSchema.safeParse>;
const messages = (result: Result, field: string) =>
  result.success
    ? []
    : result.error.issues.filter((i) => i.path[0] === field).map((i) => i.message);

const other = (fields: { date?: string; time?: string; note?: string }) =>
  recordIncidentSchema.safeParse({
    when: "other",
    date: "2026-12-02",
    time: "",
    note: "",
    ...fields,
  });

describe("recordIncidentSchema, 'Gerade eben'", () => {
  it("ignores the hidden date and time fields", () => {
    const result = recordIncidentSchema.safeParse({
      when: "now",
      date: "",
      time: "kaputt",
      note: "",
    });
    expect(result.success).toBe(true);
  });

  it("saves date and time from the device at saving, not from the hidden fields", () => {
    const values = recordIncidentSchema.parse({
      when: "now",
      date: "2020-01-01",
      time: "01:00",
      note: "test",
    });
    expect(toIncident(values)).toEqual({ date: "2026-12-02", time: "14:30", note: "test" });
  });
});

describe("recordIncidentSchema, 'Zu einem anderen Zeitpunkt'", () => {
  it("turns an empty time and a blank note into null", () => {
    const values = recordIncidentSchema.parse({
      when: "other",
      date: "2026-12-01",
      time: "",
      note: "   ",
    });
    expect(toIncident(values)).toEqual({ date: "2026-12-01", time: null, note: null });
  });

  it("keeps date and time as entered", () => {
    const values = recordIncidentSchema.parse({
      when: "other",
      date: "2026-12-01",
      time: "22:30",
      note: "test",
    });
    expect(toIncident(values)).toEqual({ date: "2026-12-01", time: "22:30", note: "test" });
  });

  it("requires a date", () => {
    expect(messages(other({ date: "" }), "date")).toContain(content.form.invalidDate);
  });

  it("rejects a future date", () => {
    expect(messages(other({ date: "2026-12-03" }), "date")).toContain(content.form.futureDate);
  });

  it("rejects a later time today, e.g. last night's time with the date left on today", () => {
    expect(messages(other({ time: "22:30" }), "time")).toContain(content.form.futureTime);
  });

  it("allows the current minute today and any time on an earlier day", () => {
    expect(other({ time: "14:30" }).success).toBe(true);
    expect(other({ date: "2026-12-01", time: "23:59" }).success).toBe(true);
  });

  it("explains an invalid time in German", () => {
    expect(messages(other({ time: "14:30:00" }), "time")).toEqual([content.form.invalidTime]);
    expect(messages(other({ time: "14.30" }), "time")).toEqual([content.form.invalidTime]);
  });

  // The form reads errors through zodResolver: the messages must land on errors.time.
  it("shows the German messages in the form", async () => {
    const resolve = (time: string) =>
      zodResolver(recordIncidentSchema)(
        { when: "other", date: "2026-12-02", time, note: "" },
        undefined,
        { fields: {}, shouldUseNativeValidation: false },
      );
    expect((await resolve("14.30")).errors.time?.message).toBe(content.form.invalidTime);
    expect((await resolve("22:30")).errors.time?.message).toBe(content.form.futureTime);
  });
});

import { expect, it } from "vite-plus/test";
import { overview, type CheckIn } from "./overview";

const due: CheckIn = {
  scheduledId: 1,
  questionnaireId: "a",
  incidentId: 1,
  dueAt: 100,
  response: null,
};
const future = { ...due, scheduledId: 2, dueAt: 200 };
const done = { ...due, scheduledId: 3, response: { createdAt: 90, score: 0 }, dueAt: 50 };
it("shows due first, including the exact deadline, and preserves a zero score", () => {
  const result = overview(
    [future, done, due, { ...done, scheduledId: 4, response: { createdAt: 80, score: 2 } }],
    100,
  );
  expect(result.rows).toEqual([
    { item: due, status: "due" },
    { item: future, status: "open" },
  ]);
  expect(result.latest).toEqual(done.response);
});
it("limits status and results to one incident, even for repeated templates", () => {
  expect(overview([done, { ...due, incidentId: 2 }], 150, 1)).toEqual({
    rows: [{ item: done, status: "completed" }],
    latest: done.response,
  });
});
it("handles an empty schedule", () => {
  expect(overview([], 100)).toEqual({ rows: [], latest: null });
});
it("keeps a completed check-in without a score out of the due list", () => {
  const response = { createdAt: 120, score: null };
  expect(overview([{ ...due, response }], 130)).toEqual({ rows: [], latest: response });
});
it("changes from planned to due without altering the source", () => {
  const items = Object.freeze([future, due]);
  expect(overview(items, 99).rows.map((row) => row.status)).toEqual(["open", "open"]);
  expect(overview(items, 200).rows.map((row) => row.status)).toEqual(["due", "due"]);
  expect(items[0]).toBe(future);
});

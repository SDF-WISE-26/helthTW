import { describe, expect, it } from "vite-plus/test";
import { SHAPES, buildTimeline, shapeForViseme, weightsAt } from "./visemes.mjs";

const SHAPE_TABLE = {
  X: [0],
  C: [1, 4, 6],
  D: [2, 9, 11],
  E: [3, 8, 10],
  F: [7, 16],
  B: [5, 12, 13, 15, 17, 19, 20],
  H: [14],
  G: [18],
  A: [21],
};

describe("shapeForViseme", () => {
  it("maps every Azure ID of the DESIGN.md table", () => {
    for (const [shape, ids] of Object.entries(SHAPE_TABLE)) {
      for (const id of ids) expect(shapeForViseme(id), `id ${id}`).toBe(shape);
    }
  });

  it("maps unknown IDs to B", () => {
    expect(shapeForViseme(99)).toBe("B");
  });

  it("exposes the nine shapes", () => {
    expect(SHAPES).toEqual(["X", "A", "B", "C", "D", "E", "F", "G", "H"]);
  });
});

describe("buildTimeline", () => {
  it("joins equal neighbours and ends at durationMs", () => {
    const events = [
      { id: 21, ms: 0 },
      { id: 2, ms: 100 },
      { id: 2, ms: 150 },
      { id: 0, ms: 300 },
    ];
    expect(buildTimeline(events, 400)).toEqual([
      { shape: "A", start: 0, end: 100 },
      { shape: "D", start: 100, end: 300 },
      { shape: "X", start: 300, end: 400 },
    ]);
  });

  it("does not append an X segment when the last event is not silence", () => {
    expect(buildTimeline([{ id: 21, ms: 0 }], 300)).toEqual([{ shape: "A", start: 0, end: 300 }]);
  });

  it("sorts events by ms", () => {
    const events = [
      { id: 2, ms: 100 },
      { id: 21, ms: 0 },
    ];
    expect(buildTimeline(events, 300).map((s) => s.shape)).toEqual(["A", "D"]);
  });

  it("merges a segment under 40 ms into the previous one", () => {
    const events = [
      { id: 21, ms: 0 },
      { id: 14, ms: 100 },
      { id: 2, ms: 120 },
    ];
    expect(buildTimeline(events, 300)).toEqual([
      { shape: "A", start: 0, end: 120 },
      { shape: "D", start: 120, end: 300 },
    ]);
  });

  it("merges a short first segment into the next one", () => {
    const events = [
      { id: 21, ms: 0 },
      { id: 2, ms: 20 },
    ];
    expect(buildTimeline(events, 300)).toEqual([{ shape: "D", start: 0, end: 300 }]);
  });

  it("joins neighbours that become equal after a merge", () => {
    const events = [
      { id: 21, ms: 0 },
      { id: 14, ms: 100 },
      { id: 21, ms: 120 },
    ];
    expect(buildTimeline(events, 300)).toEqual([{ shape: "A", start: 0, end: 300 }]);
  });

  it("returns [] for no events and drops events at or after durationMs", () => {
    expect(buildTimeline([], 500)).toEqual([]);
    expect(buildTimeline([{ id: 2, ms: 900 }], 500)).toEqual([]);
    expect(buildTimeline([{ id: 2, ms: 500 }], 500)).toEqual([]);
    expect(
      buildTimeline(
        [
          { id: 2, ms: 0 },
          { id: 21, ms: 900 },
        ],
        500,
      ),
    ).toEqual([{ shape: "D", start: 0, end: 500 }]);
  });
});

describe("weightsAt", () => {
  const tl = [
    { shape: "A", start: 0, end: 100 },
    { shape: "D", start: 100, end: 300 },
  ];
  const sum = (w) => Object.values(w).reduce((a, b) => a + b, 0);

  it("crossfades from the previous shape during the first 60 ms", () => {
    const w = weightsAt(tl, 130);
    expect(w.mouthA).toBe(50);
    expect(w.mouthD).toBe(50);
    expect(sum(w)).toBe(100);
  });

  it("is fully the current shape after the fade", () => {
    const w = weightsAt(tl, 200);
    expect(w.mouthD).toBe(100);
    expect(sum(w)).toBe(100);
  });

  it("crossfades the first segment from X", () => {
    const w = weightsAt(tl, 30);
    expect(w.mouthA).toBe(50);
    expect(w.mouthX).toBe(50);
  });

  it("returns integers summing to 100 everywhere", () => {
    for (let t = 0; t < 300; t += 7) {
      const w = weightsAt(tl, t, 47);
      expect(sum(w)).toBe(100);
      for (const v of Object.values(w)) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it("returns X 100 for an empty timeline and outside the timeline", () => {
    const rest = {
      mouthA: 0,
      mouthB: 0,
      mouthC: 0,
      mouthD: 0,
      mouthE: 0,
      mouthF: 0,
      mouthG: 0,
      mouthH: 0,
      mouthX: 100,
    };
    expect(weightsAt([], 100)).toEqual(rest);
    expect(weightsAt(tl, 300)).toEqual(rest);
    expect(weightsAt(tl, 999)).toEqual(rest);
    expect(weightsAt(tl, -5)).toEqual(rest);
  });
});

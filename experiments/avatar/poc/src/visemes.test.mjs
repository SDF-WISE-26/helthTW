import { describe, expect, it } from "vite-plus/test";
import { SHAPES, applyWordRules, buildTimeline, shapeForViseme, weightsAt } from "./visemes.mjs";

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

const shapes = (tl) => tl.map((s) => s.shape);
const ev = (pairs) => pairs.map(([id, ms]) => ({ id, ms }));

describe("no coarticulation", () => {
  it("consonants keep their own shape next to E and F", () => {
    const tl = buildTimeline(
      ev([
        [7, 0],
        [5, 100],
        [3, 200],
        [19, 300],
        [0, 400],
      ]),
      600,
    );
    expect(shapes(tl)).toEqual(["F", "B", "E", "B", "X"]);
  });
});

describe("iAsB option", () => {
  const events = ev([
    [2, 0],
    [6, 100],
    [2, 200],
  ]);
  it("maps ID 6 to C by default (user's pick) and to B with iAsB true", () => {
    expect(shapes(buildTimeline(events, 400))).toEqual(["D", "C", "D"]);
    expect(shapeForViseme(6)).toBe("C");
    expect(shapes(buildTimeline(events, 400, { iAsB: true }))).toEqual(["D", "B", "D"]);
  });

  it("maps ID 6 to C with iAsB false and leaves other IDs alone", () => {
    expect(shapes(buildTimeline(events, 400, { iAsB: false }))).toEqual(["D", "C", "D"]);
    expect(shapeForViseme(6, { iAsB: false })).toBe("C");
    expect(shapeForViseme(5, { iAsB: false })).toBe("B");
  });

  it("does not override an explicit event shape", () => {
    const tl = buildTimeline([{ id: 6, ms: 0, shape: "F" }], 200, { iAsB: false });
    expect(shapes(tl)).toEqual(["F"]);
  });
});

describe("applyWordRules", () => {
  it("sets E for ö and F for ü on the matching vowel viseme", () => {
    const events = ev([
      [16, 0],
      [1, 100],
      [19, 200],
    ]);
    const out = applyWordRules(events, [{ text: "Schön", ms: 0, endMs: 250 }]);
    expect(out[1].shape).toBe("E");
    expect(out[0].shape).toBeUndefined();
    const out2 = applyWordRules(
      ev([
        [12, 0],
        [4, 100],
      ]),
      [{ text: "Büro", ms: 0, endMs: 250 }],
    );
    expect(out2[1].shape).toBe("F");
  });

  it("uses the k-th vowel group for the k-th vowel viseme", () => {
    // Möbel: ö = group 0, e = group 1 -> only the first vowel viseme changes
    const out = applyWordRules(
      ev([
        [21, 0],
        [1, 100],
        [19, 200],
        [4, 300],
      ]),
      [{ text: "Möbel", ms: 0, endMs: 400 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, "E", undefined, undefined]);
    // Müßeis: ü = group 0 -> first vowel viseme only; "ei" is one group
    const out2 = applyWordRules(
      ev([
        [1, 0],
        [4, 100],
      ]),
      [{ text: "Müßeis", ms: 0, endMs: 300 }],
    );
    expect(out2[0].shape).toBe("F");
    expect(out2[1].shape).toBeUndefined();
  });

  it("uses the second vowel viseme for ü in the second group", () => {
    const out = applyWordRules(
      ev([
        [3, 0],
        [4, 100],
        [3, 200],
      ]),
      [{ text: "Gemüse", ms: 0, endMs: 400 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, "F", undefined]);
  });

  it("counts a diphthong before ö as one group", () => {
    // Bauöl: au = group 0, ö = group 1 (would be group 2 without "au")
    const out = applyWordRules(
      ev([
        [2, 0],
        [1, 100],
      ]),
      [{ text: "Bauöl", ms: 0, endMs: 300 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, "E"]);
  });

  it("counts ei before ö as one group", () => {
    const out = applyWordRules(
      ev([
        [2, 0],
        [1, 100],
      ]),
      [{ text: "Kleinöl", ms: 0, endMs: 300 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, "E"]);
  });

  it("ignores broken word lists and entries", () => {
    const events = ev([[1, 0]]);
    for (const bad of [undefined, null, "x", 5, {}]) {
      expect(applyWordRules(events, bad)).toEqual(events);
    }
    const out = applyWordRules(events, [
      null,
      { text: 5, ms: 0, endMs: 100 },
      { text: "ö", ms: "0", endMs: 100 },
      { text: "ö", ms: 0 },
      { text: "ö", ms: 0, endMs: 100 },
    ]);
    expect(out[0].shape).toBe("E");
  });

  it("is case-insensitive", () => {
    const out = applyWordRules(ev([[1, 0]]), [{ text: "ÖL", ms: 0, endMs: 100 }]);
    expect(out[0].shape).toBe("E");
  });

  it("skips a vowel group without a vowel viseme", () => {
    const out = applyWordRules(ev([[19, 0]]), [{ text: "Möwen", ms: 0, endMs: 100 }]);
    expect(out[0].shape).toBeUndefined();
  });

  it("ignores words without ü or ö and visemes outside the word", () => {
    const events = ev([
      [1, 0],
      [1, 1000],
    ]);
    expect(applyWordRules(events, [{ text: "Haus", ms: 0, endMs: 500 }])).toEqual(events);
    const out = applyWordRules(events, [{ text: "schön", ms: 0, endMs: 500 }]);
    expect(out[0].shape).toBe("E");
    expect(out[1].shape).toBeUndefined();
  });

  it("gives a viseme to the first word containing it (20 ms margin)", () => {
    const events = ev([[1, 110]]);
    const out = applyWordRules(events, [
      { text: "da", ms: 0, endMs: 100 },
      { text: "ö", ms: 100, endMs: 200 },
    ]);
    // 110 lies in "da" (< 120): the ö word gets no vowel viseme
    expect(out[0].shape).toBeUndefined();
  });

  it("does not mutate its input", () => {
    const events = ev([[1, 0]]);
    const words = [{ text: "ö", ms: 0, endMs: 100 }];
    const out = applyWordRules(events, words);
    expect(events).toEqual([{ id: 1, ms: 0 }]);
    expect(out).not.toBe(events);
    expect(out[0]).not.toBe(events[0]);
    expect(words).toEqual([{ text: "ö", ms: 0, endMs: 100 }]);
  });

  it("returns the events unchanged without words", () => {
    expect(applyWordRules(ev([[1, 0]]), [])).toEqual([{ id: 1, ms: 0 }]);
  });
});

describe("buildTimeline uses an event shape override", () => {
  it("prefers e.shape over the ID", () => {
    const tl = buildTimeline([{ id: 1, ms: 0, shape: "E" }], 200);
    expect(shapes(tl)).toEqual(["E"]);
  });
});

describe("real Azure sentences", () => {
  const schoen = ev([
    [0, 50],
    [16, 91],
    [1, 322],
    [19, 526],
    [0, 702],
    [19, 879],
    [2, 933],
    [15, 1015],
    [19, 1096],
    [7, 1191],
    [19, 1232],
    [2, 1327],
    [21, 1436],
    [6, 1531],
    [15, 1626],
    [19, 1776],
    [0, 1938],
  ]);
  const schoenWords = [
    { text: "Schön", ms: 91, endMs: 620 },
    { text: "dass", ms: 870, endMs: 1090 },
    { text: "du", ms: 1090, endMs: 1280 },
    { text: "da", ms: 1280, endMs: 1520 },
    { text: "bist", ms: 1520, endMs: 1900 },
  ];
  const ueber = ev([
    [0, 50],
    [4, 91],
    [21, 281],
    [4, 363],
    [21, 485],
    [7, 566],
    [19, 661],
    [12, 716],
    [1, 879],
    [19, 974],
    [18, 1055],
    [14, 1178],
    [6, 1273],
    [20, 1395],
    [19, 1477],
    [21, 1599],
    [1, 1667],
    [18, 1857],
    [19, 2007],
    [0, 2237],
  ]);
  const ueberWords = [
    { text: "Über", ms: 91, endMs: 520 },
    { text: "München", ms: 540, endMs: 1030 },
    { text: "fliegen", ms: 1080, endMs: 1540 },
    { text: "Möwen", ms: 1590, endMs: 2080 },
  ];

  it("Schön: sch F, ö E, n back to B, then the pause", () => {
    const tl = buildTimeline(applyWordRules(schoen, schoenWords), 2271);
    expect(tl.slice(0, 3)).toEqual([
      { shape: "X", start: 50, end: 91 },
      { shape: "F", start: 91, end: 322 },
      { shape: "E", start: 322, end: 526 },
    ]);
    expect(tl[3]).toEqual({ shape: "B", start: 526, end: 702 });
    expect(tl[4].shape).toBe("X");
  });

  it("Schön without word rules keeps the plain mapping (C then B)", () => {
    const tl = buildTimeline(schoen, 2271);
    expect(shapes(tl).slice(1, 4)).toEqual(["F", "C", "B"]);
  });

  it("Über München fliegen Möwen: rounded Ü, ö of Möwen is E, i stays wide open by default", () => {
    const events = applyWordRules(ueber, ueberWords);
    expect(events.find((e) => e.ms === 91).shape).toBe("F");
    expect(events.find((e) => e.ms === 1667).shape).toBe("E");
    const tl = buildTimeline(events, 2554);
    expect(tl.find((s) => s.start === 91).shape).toBe("F");
    expect(tl.find((s) => s.start === 1667).shape).toBe("E");
    // the ID 6 in "fliegen" keeps the wide C unless iAsB is on
    expect(tl.find((s) => s.start <= 1273 && s.end > 1273).shape).toBe("C");
  });
});

describe("Ich höre dir zu.", () => {
  it("consonants stay B, only ö gets E", () => {
    const events = ev([
      [0, 50],
      [6, 104],
      [12, 267],
      [12, 376],
      [1, 471],
      [13, 634],
      [1, 729],
      [19, 797],
      [6, 865],
      [4, 974],
      [19, 1055],
      [15, 1137],
      [7, 1218],
      [0, 1463],
    ]);
    const words = [
      { text: "Ich", ms: 104, endMs: 330 },
      { text: "höre", ms: 330, endMs: 790 },
      { text: "dir", ms: 800, endMs: 1050 },
      { text: "zu", ms: 1050, endMs: 1400 },
    ];
    const tl = buildTimeline(applyWordRules(events, words), 1780);
    const at = (ms) => tl.find((s) => s.start <= ms && ms < s.end).shape;
    expect(at(104)).toBe("C"); // I
    expect(at(376)).toBe("B"); // h
    expect(at(471)).toBe("E"); // ö
    expect(at(1137)).toBe("B"); // z
    expect(at(1218)).toBe("F"); // u
  });
});

// ---- Rules from the comparison with Rhubarb Lip Sync (2026-12-07), defaults since 2026-12-09 ----

describe("applyWordRules u option (short u)", () => {
  // Real Azure de-DE: short u arrives as ID 4, the same ID as e.
  it("sets F on the u vowel by default, and not with u: false", () => {
    const und = ev([
      [0, 0],
      [4, 50],
      [19, 188],
    ]);
    const words = [{ text: "Und", ms: 40, endMs: 400 }];
    expect(applyWordRules(und, words)[1].shape).toBe("F");
    expect(applyWordRules(und, words, { u: false })[1].shape).toBeUndefined();
  });

  it("only changes the u group of Mutter, not the -er", () => {
    const out = applyWordRules(
      ev([
        [21, 0],
        [4, 100],
        [19, 163],
        [4, 288],
      ]),
      [{ text: "Mutter", ms: 0, endMs: 400 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, "F", undefined, undefined]);
  });

  it("leaves au and eu alone", () => {
    const out = applyWordRules(
      ev([
        [12, 0],
        [9, 100],
        [15, 263],
      ]),
      [{ text: "Haus", ms: 0, endMs: 300 }],
    );
    expect(out[1].shape).toBeUndefined();
  });

  it("does not count the u of qu as a vowel", () => {
    const out = applyWordRules(
      ev([
        [20, 0],
        [4, 100],
        [14, 200],
        [1, 300],
      ]),
      [{ text: "Quelle", ms: 0, endMs: 400 }],
    );
    expect(out.map((e) => e.shape)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("skips ü and ö with umlauts: false", () => {
    const out = applyWordRules(
      ev([
        [16, 0],
        [1, 100],
      ]),
      [{ text: "Schön", ms: 0, endMs: 250 }],
      { umlauts: false },
    );
    expect(out[1].shape).toBeUndefined();
  });
});

describe("buildTimeline diphthongs option", () => {
  const seg = (tl) => tl.map((s) => [s.shape, s.start, s.end]);

  it("can be turned off with diphthongs: false", () => {
    const tl = buildTimeline(
      ev([
        [11, 0],
        [19, 300],
      ]),
      400,
      { diphthongs: false },
    );
    expect(seg(tl)).toEqual([
      ["D", 0, 300],
      ["B", 300, 400],
    ]);
  });

  it("splits ai (11) into D then B at 60 %", () => {
    const tl = buildTimeline(
      ev([
        [11, 0],
        [19, 300],
      ]),
      400,
    );
    expect(seg(tl)).toEqual([
      ["D", 0, 180],
      ["B", 180, 400],
    ]);
  });

  it("starts a short ai (under 200 ms) with C", () => {
    const tl = buildTimeline(
      ev([
        [11, 0],
        [15, 150],
      ]),
      300,
    );
    expect(seg(tl)).toEqual([
      ["C", 0, 90],
      ["B", 90, 300],
    ]);
  });

  it("splits au (9) into D then E, C first under 300 ms", () => {
    const long = buildTimeline(
      ev([
        [9, 0],
        [15, 400],
      ]),
      500,
    );
    expect(seg(long)).toEqual([
      ["D", 0, 240],
      ["E", 240, 400],
      ["B", 400, 500],
    ]);
    const short = buildTimeline(
      ev([
        [9, 0],
        [15, 250],
      ]),
      350,
    );
    expect(seg(short)).toEqual([
      ["C", 0, 150],
      ["E", 150, 250],
      ["B", 250, 350],
    ]);
  });

  it("splits oi (10) into E then B", () => {
    const tl = buildTimeline(ev([[10, 0]]), 200, {});
    expect(seg(tl)).toEqual([
      ["E", 0, 120],
      ["B", 120, 200],
    ]);
  });

  it("keeps an event with a shape override whole", () => {
    const tl = buildTimeline([{ id: 11, ms: 0, shape: "E" }], 300, {});
    expect(seg(tl)).toEqual([["E", 0, 300]]);
  });
});

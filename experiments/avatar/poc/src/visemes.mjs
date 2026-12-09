// Azure viseme events -> mouth shape timeline -> blend weights. No imports: loads in the browser as-is.

export const SHAPES = Object.freeze(["X", "A", "B", "C", "D", "E", "F", "G", "H"]);

const MIN_SEGMENT_MS = 40;

const SHAPE_BY_VISEME = {
  0: "X",
  1: "C",
  4: "C",
  6: "B",
  2: "D",
  9: "D",
  11: "D",
  3: "E",
  8: "E",
  10: "E",
  7: "F",
  16: "F",
  5: "B",
  12: "B",
  13: "B",
  15: "B",
  17: "B",
  19: "B",
  20: "B",
  14: "H",
  18: "G",
  21: "A",
};

// iAsB: ID 6 (i, j) uses the narrow B; off (default, picked by eye) gives the wide C.
export function shapeForViseme(id, { iAsB = false } = {}) {
  if (id === 6 && !iAsB) return "C";
  return SHAPE_BY_VISEME[id] ?? "B";
}

function joinEqual(segments) {
  const out = [];
  for (const seg of segments) {
    const last = out[out.length - 1];
    if (last && last.shape === seg.shape) last.end = seg.end;
    else out.push({ ...seg });
  }
  return out;
}

const VOWEL_GROUPS = /äu|eu|au|ei|ai|ie|aa|ee|oo|[aeiouäöüy]/g;
const MARGIN_MS = 20;

// Azure has no ü/ö shapes of its own, and sends short u as ID 4 like e. Uses the written word
// to set F (ü, u) or E (ö) on the matching vowel viseme.
// Returns new events; the input is not changed.
export function applyWordRules(events, words, { umlauts = true, u = true } = {}) {
  const out = events.map((e) => ({ ...e }));
  words = (Array.isArray(words) ? words : []).filter(
    (w) => w && typeof w.text === "string" && Number.isFinite(w.ms) && Number.isFinite(w.endMs),
  );
  const owner = out.map((e) =>
    words.findIndex((w) => e.ms >= w.ms - MARGIN_MS && e.ms < w.endMs + MARGIN_MS),
  );
  words.forEach((word, w) => {
    // The u of qu is a consonant (kv), not a vowel group.
    const text = word.text.toLowerCase().replaceAll("qu", "q");
    const targets = { ...(umlauts && { ü: "F", ö: "E" }), ...(u && { u: "F" }) };
    if (![...text].some((c) => c in targets)) return;
    const vowels = out
      .filter((_, i) => owner[i] === w && out[i].id >= 1 && out[i].id <= 11)
      .toSorted((a, b) => a.ms - b.ms);
    (text.match(VOWEL_GROUPS) ?? []).forEach((group, k) => {
      if (k < vowels.length && group in targets) vowels[k].shape = targets[group];
    });
  });
  return out;
}

// Diphthong IDs as two shapes (Rhubarb Lip Sync): [first, second, below this length first is C].
const DIPHTHONGS = { 9: ["D", "E", 300], 10: ["E", "B", 0], 11: ["D", "B", 200] };

// options: iAsB (default false), diphthongs (split 9/10/11 at 60 %, default true).
export function buildTimeline(events, durationMs, options = {}) {
  const kept = events.filter((e) => e.ms < durationMs).toSorted((a, b) => a.ms - b.ms);
  const sorted = kept.flatMap((e, i) => {
    const start = e.ms;
    const end = i + 1 < kept.length ? kept[i + 1].ms : durationMs;
    const split = options.diphthongs !== false && !e.shape ? DIPHTHONGS[e.id] : undefined;
    if (!split) return [{ shape: e.shape ?? shapeForViseme(e.id, options), start, end }];
    const [first, second, shortMs] = split;
    const mid = start + Math.round((end - start) * 0.6);
    return [
      { shape: end - start < shortMs ? "C" : first, start, end: mid },
      { shape: second, start: mid, end },
    ];
  });

  let segments = joinEqual(sorted);
  for (;;) {
    const i = segments.findIndex((s) => s.end - s.start < MIN_SEGMENT_MS);
    if (i === -1 || segments.length === 1) break;
    if (i > 0) segments[i - 1].end = segments[i].end;
    else segments[1].start = segments[0].start;
    segments.splice(i, 1);
    segments = joinEqual(segments);
  }
  return segments;
}

function restWeights() {
  const weights = {};
  for (const shape of SHAPES) weights[`mouth${shape}`] = 0;
  weights.mouthX = 100;
  return weights;
}

export function weightsAt(timeline, tMs, fadeMs = 60) {
  const i = timeline.findIndex((s) => tMs >= s.start && tMs < s.end);
  const weights = restWeights();
  if (i === -1) return weights;

  const current = timeline[i];
  const into = tMs - current.start;
  if (fadeMs <= 0 || into >= fadeMs) {
    weights.mouthX = 0;
    weights[`mouth${current.shape}`] = 100;
    return weights;
  }

  const previous = i > 0 ? timeline[i - 1].shape : "X";
  const progress = into / fadeMs;
  weights.mouthX = 0;
  let a = Math.round(progress * 100);
  let b = Math.round((1 - progress) * 100);
  // Rounding remainder goes to the larger weight.
  const rest = 100 - a - b;
  if (a >= b) a += rest;
  else b += rest;
  weights[`mouth${previous}`] += b;
  weights[`mouth${current.shape}`] += a;
  return weights;
}

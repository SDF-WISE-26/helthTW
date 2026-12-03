import type { AvatarVisemeWeights } from "./avatar-contract";
import { clamp } from "./avatar-physics";

/**
 * Average normalized FFT magnitude (0..1) in a frequency band [lowHz, highHz].
 */
function bandAverage(
  bins: Uint8Array,
  sampleRate: number,
  fftSize: number,
  lowHz: number,
  highHz: number,
): number {
  const binHz = sampleRate / fftSize;
  const start = clamp(Math.floor(lowHz / binHz), 0, bins.length - 1);
  const end = clamp(Math.ceil(highHz / binHz), start, bins.length - 1);
  let sum = 0;
  let count = 0;
  for (let i = start; i <= end; i++) {
    sum += (bins[i] ?? 0) / 255;
    count++;
  }
  return count > 0 ? sum / count : 0;
}

/**
 * Extracts multi-shape 4-axis viseme weights from live Web Audio FFT frequency data.
 *
 * Acoustic mapping (German speech formants):
 * - Low fundamental + F1 (240–900 Hz): jaw openness ('a', 'o', 'ö', voiced vowels)
 * - Mid-low rounded formant (300–750 Hz with low F2): lip rounding ('o', 'u')
 * - High F2 formant (1100–2800 Hz): horizontal lip spread ('e', 'i', 'ä')
 * - High fricative/sibilant band (3200–7200 Hz): narrow constriction ('s', 'sch', 'f', 'ch')
 */
export function extractFormantVisemes(
  freqBins: Uint8Array,
  sampleRate: number,
  fftSize: number,
  previous: AvatarVisemeWeights,
): AvatarVisemeWeights {
  const lowF1 = bandAverage(freqBins, sampleRate, fftSize, 220, 880);
  const midF2 = bandAverage(freqBins, sampleRate, fftSize, 1050, 2750);
  const highFric = bandAverage(freqBins, sampleRate, fftSize, 3200, 7200);

  // Noise floor gating so quiet pauses cleanly close the mouth
  const rawEnergy = lowF1 * 0.58 + midF2 * 0.3 + highFric * 0.12;
  const gatedEnergy = clamp((rawEnergy - 0.055) * 2.75, 0, 1);

  if (gatedEnergy < 0.02) {
    return {
      open: previous.open * 0.72,
      wide: previous.wide * 0.72,
      round: previous.round * 0.72,
      narrow: previous.narrow * 0.72,
      energy: previous.energy * 0.72,
    };
  }

  const ratioWide = midF2 / (lowF1 + 0.08);
  const ratioRound = lowF1 / (midF2 + 0.16);
  const ratioNarrow = highFric / (lowF1 + midF2 + 0.1);

  const targetOpen = clamp((lowF1 * 1.65 + midF2 * 0.55 - 0.08) * 1.45, 0, 1);
  const targetWide = clamp((ratioWide - 0.38) * 1.05 * gatedEnergy, 0, 1);
  const targetRound = clamp((ratioRound - 0.82) * 0.72 * gatedEnergy, 0, 1);
  const targetNarrow = clamp((ratioNarrow - 0.28) * 1.35 * gatedEnergy, 0, 1);

  // Asymmetric smoothing: snappy attack (0.58) so syllables feel crisp, softer release (0.3)
  const smooth = (prev: number, next: number) => prev + (next - prev) * (next > prev ? 0.58 : 0.3);

  return {
    open: smooth(previous.open, targetOpen),
    wide: smooth(previous.wide, targetWide),
    round: smooth(previous.round, targetRound),
    narrow: smooth(previous.narrow, targetNarrow),
    energy: smooth(previous.energy, gatedEnergy),
  };
}

/**
 * Generates expressive German-vowel/consonant viseme weights from a text character
 * or streaming cadence (used when Web Speech API or silent streaming chat drives Lio).
 */
export function visemeForGermanChar(char: string): AvatarVisemeWeights {
  const c = char.toLowerCase();
  if ("aä".includes(c)) return { open: 0.92, wide: 0.32, round: 0.18, narrow: 0, energy: 0.85 };
  if ("ei".includes(c)) return { open: 0.42, wide: 0.88, round: 0.04, narrow: 0.08, energy: 0.72 };
  if ("oö".includes(c)) return { open: 0.68, wide: 0.06, round: 0.92, narrow: 0, energy: 0.78 };
  if ("uü".includes(c)) return { open: 0.34, wide: 0.04, round: 0.96, narrow: 0.1, energy: 0.66 };
  if ("fvszßc".includes(c))
    return { open: 0.18, wide: 0.38, round: 0.06, narrow: 0.85, energy: 0.48 };
  if ("mbp".includes(c)) return { open: 0.03, wide: 0.12, round: 0.08, narrow: 0.2, energy: 0.2 };
  if ("lrndtgkhwjqxy".includes(c))
    return { open: 0.38, wide: 0.34, round: 0.22, narrow: 0.24, energy: 0.52 };
  // Punctuation / spaces = brief calm breath pause
  return { open: 0.02, wide: 0.04, round: 0, narrow: 0, energy: 0.05 };
}

/**
 * Smoothly blends procedural speech cadence for live streaming chat replies
 * (gentle, believable mouth cadence synced to the latest streamed characters).
 */
export function sampleCadenceVisemes(
  text: string,
  nowMs: number,
  previous: AvatarVisemeWeights,
): AvatarVisemeWeights {
  if (!text.trim()) {
    return {
      open: previous.open * 0.75,
      wide: previous.wide * 0.75,
      round: previous.round * 0.75,
      narrow: previous.narrow * 0.75,
      energy: previous.energy * 0.75,
    };
  }

  // Advance roughly 11 characters per second along the recent text window
  const recent = text.slice(-48);
  const charIndex = Math.floor((nowMs / 92) % recent.length);
  const base = visemeForGermanChar(recent[charIndex] ?? " ");
  // Subtle natural syllable pulse envelope
  const pulse = 0.72 + 0.28 * Math.sin((nowMs / 92) * Math.PI * 2);

  const smooth = (prev: number, next: number) => prev + (next - prev) * 0.38;
  return {
    open: smooth(previous.open, base.open * pulse),
    wide: smooth(previous.wide, base.wide * pulse),
    round: smooth(previous.round, base.round * pulse),
    narrow: smooth(previous.narrow, base.narrow * pulse),
    energy: smooth(previous.energy, base.energy * pulse),
  };
}

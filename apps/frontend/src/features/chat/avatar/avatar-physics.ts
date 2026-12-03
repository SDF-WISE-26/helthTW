import type { BreathingSnapshot } from "./avatar-contract";

export type SpringState = {
  value: number;
  velocity: number;
};

export function createSpring(initial = 0): SpringState {
  return { value: initial, velocity: 0 };
}

/**
 * Semi-implicit Euler 2nd-order spring integrator.
 * Clamps dt to avoid instability after background tab switches.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): number {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.045);
  const force = (target - state.value) * stiffness;
  const accel = force - state.velocity * damping;
  state.velocity += accel * clampedDt;
  state.value += state.velocity * clampedDt;
  return state.value;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Guided 4s inhale -> 4s hold -> 6s exhale (14s cycle) grounding rhythm.
 * Proven calming vagal ratio (longer exhale than inhale) for post-incident regulation.
 */
const INHALE_S = 4;
const HOLD_S = 4;
const EXHALE_S = 6;
const CYCLE_S = INHALE_S + HOLD_S + EXHALE_S;

export function sampleCoBreathing(elapsedMs: number): BreathingSnapshot {
  const cyclePos = (((elapsedMs / 1000) % CYCLE_S) + CYCLE_S) % CYCLE_S;

  if (cyclePos < INHALE_S) {
    const p = cyclePos / INHALE_S;
    // Gentle sine ease-in-out for lungs filling
    const expansion = 0.5 - 0.5 * Math.cos(p * Math.PI);
    return {
      phase: "inhale",
      expansion,
      secondsLeft: Math.max(1, Math.ceil(INHALE_S - cyclePos)),
      label: "Einatmen",
    };
  }

  if (cyclePos < INHALE_S + HOLD_S) {
    const holdPos = cyclePos - INHALE_S;
    // Micro plateau pulse so holding feels alive, never frozen
    const expansion = 1 - Math.sin((holdPos / HOLD_S) * Math.PI) * 0.025;
    return {
      phase: "hold",
      expansion,
      secondsLeft: Math.max(1, Math.ceil(HOLD_S - holdPos)),
      label: "Kurz halten",
    };
  }

  const exhalePos = cyclePos - INHALE_S - HOLD_S;
  const p = exhalePos / EXHALE_S;
  // Slightly softer deceleration at the end of the exhale
  const eased = 0.5 - 0.5 * Math.cos(p * Math.PI);
  return {
    phase: "exhale",
    expansion: 1 - eased,
    secondsLeft: Math.max(1, Math.ceil(EXHALE_S - exhalePos)),
    label: "Langsam ausatmen",
  };
}

/**
 * Deterministic-feeling natural eye blink generator with occasional double blinks.
 * Returns eyelid openness in [0.04, 1].
 */
export type BlinkScheduler = {
  nextBlinkAt: number;
  blinkStart: number | null;
  doublePending: boolean;
};

export function createBlinkScheduler(now: number): BlinkScheduler {
  return {
    nextBlinkAt: now + 1800,
    blinkStart: null,
    doublePending: false,
  };
}

const BLINK_DURATION_MS = 165;

export function sampleBlink(scheduler: BlinkScheduler, now: number): number {
  if (scheduler.blinkStart === null && now >= scheduler.nextBlinkAt) {
    scheduler.blinkStart = now;
  }

  if (scheduler.blinkStart !== null) {
    const elapsed = now - scheduler.blinkStart;
    if (elapsed >= BLINK_DURATION_MS) {
      scheduler.blinkStart = null;
      if (scheduler.doublePending) {
        scheduler.doublePending = false;
        scheduler.nextBlinkAt = now + 220;
      } else {
        // Pseudo-random interval between 2.6s and 5.4s, with ~18% double-blink chance
        const hash = Math.abs(Math.sin(now * 0.0137) * 10000) % 1;
        scheduler.doublePending = hash < 0.18;
        scheduler.nextBlinkAt = now + 2600 + hash * 2800;
      }
      return 1;
    }

    // Fast close (first 42%), softer open (remaining 58%)
    const progress = elapsed / BLINK_DURATION_MS;
    const closeAmount =
      progress < 0.42
        ? Math.sin((progress / 0.42) * (Math.PI / 2))
        : Math.cos(((progress - 0.42) / 0.58) * (Math.PI / 2));
    return clamp(1 - closeAmount * 0.96, 0.04, 1);
  }

  return 1;
}

/**
 * Subtle organic eye drift (micro-saccades) so the character looks alive even when idle.
 */
export function sampleIdleGaze(now: number): { x: number; y: number } {
  const t = now / 1000;
  const x = Math.sin(t * 0.31) * 0.22 + Math.sin(t * 0.79 + 1.3) * 0.09;
  const y = Math.cos(t * 0.24 + 0.6) * 0.14 + Math.sin(t * 0.61) * 0.06;
  return { x, y };
}

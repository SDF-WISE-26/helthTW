import type { RefObject } from "react";

/**
 * High-level emotional posture of the companion.
 * Designed to map 1:1 to a future Rive State Machine enum or ViewModel property.
 */
export type AvatarMood = "calm" | "warm" | "empathetic" | "listening" | "thinking" | "grounding";

/**
 * Current conversational activity state.
 * Drives continuous behaviors (leaning in, thinking gaze, lip-sync, breathing guide, crisis stillness).
 */
export type AvatarActivity =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "breathing"
  | "crisis_still";

/**
 * Expressive one-shot body/hand gestures layered smoothly over any mood.
 */
export type AvatarGesture = "wave" | "nod" | "heart" | "offer" | "chin_think" | "open_hands";

export type AvatarGestureEvent = {
  id: number;
  kind: AvatarGesture;
  startedAt: number;
};

/**
 * Continuous 4-axis viseme weights (0..1) extracted from real-time audio formants
 * or text-cadence synthesis. Matches standard Rive / 2D mouth blendspace inputs.
 */
export type AvatarVisemeWeights = {
  /** Jaw openness — strong on 'a', 'o', stressed vowels */
  open: number;
  /** Horizontal mouth spread — strong on 'e', 'i', gentle smiles */
  wide: number;
  /** Lip rounding / pucker — strong on 'o', 'u', 'ö', 'ü' */
  round: number;
  /** Narrow constriction — strong on fricatives/sibilants 's', 'f', 'sch' */
  narrow: number;
  /** Overall vocal energy (0..1) for subtle head/hand emphasis and aura glow */
  energy: number;
};

export const REST_VISEMES: AvatarVisemeWeights = {
  open: 0,
  wide: 0,
  round: 0,
  narrow: 0,
  energy: 0,
};

/**
 * Guided 4-4-6 co-breathing state so UI labels and character motion stay locked in phase.
 */
export type BreathingPhase = "inhale" | "hold" | "exhale";

export type BreathingSnapshot = {
  phase: BreathingPhase;
  /** 0 = deflated/exhaled, 1 = full inhale */
  expansion: number;
  /** Seconds remaining in current phase (rounded up for display) */
  secondsLeft: number;
  /** German cue label */
  label: string;
};

/**
 * Normalized gaze target in [-1, 1] for x (left/right) and y (up/down).
 */
export type AvatarGaze = {
  x: number;
  y: number;
};

/**
 * Renderer-agnostic props contract.
 * Swap <LioSvgRenderer /> for a future Rive <LioRiveRenderer /> without changing
 * chat integration, audio lip-sync, or gesture triggers.
 */
export type AvatarRendererProps = {
  mood: AvatarMood;
  activity: AvatarActivity;
  gesture: AvatarGestureEvent | null;
  /** Ref updated at 60fps without triggering React re-renders */
  visemes: RefObject<AvatarVisemeWeights>;
  /** Ref updated on pointer move / focus without triggering React re-renders */
  gaze: RefObject<AvatarGaze>;
  /** Ref updated from microphone amplitude (0..1) while listening */
  micLevel: RefObject<number>;
  /** Timestamp (performance.now()) when co-breathing started, or null */
  breathingStartedAt: number | null;
  /** Layout framing: full stage vs compact docked companion */
  variant?: "stage" | "dock";
  /** Accessible label for the visual companion */
  label?: string;
  className?: string;
};

export const MOOD_LABELS: Record<AvatarMood, string> = {
  calm: "Ruhig",
  warm: "Warm",
  empathetic: "Mitgefühl",
  listening: "Zuhören",
  thinking: "Nachdenken",
  grounding: "Atmen",
};

export const ACTIVITY_STATUS_LABELS: Record<AvatarActivity, string> = {
  idle: "Da für dich",
  listening: "Hört zu",
  thinking: "Denkt mit",
  speaking: "Spricht",
  breathing: "Atmet mit dir",
  crisis_still: "Hilfe im Fokus",
};

import type {
  AvatarActivity,
  AvatarGaze,
  AvatarGesture,
  AvatarGestureEvent,
  AvatarMood,
  AvatarVisemeWeights,
  BreathingSnapshot,
} from "./avatar-contract";
import {
  clamp,
  createBlinkScheduler,
  createSpring,
  lerp,
  sampleBlink,
  sampleCoBreathing,
  sampleIdleGaze,
  smoothstep,
  stepSpring,
  type BlinkScheduler,
  type SpringState,
} from "./avatar-physics";

export type ArmPose = {
  elbowX: number;
  elbowY: number;
  wristX: number;
  wristY: number;
  handAngle: number;
  handSpread: number; // 0 = relaxed tucked, 1 = open palm fingers spread
};

export type RigPose = {
  // Torso & head macro transforms
  bodyX: number;
  bodyY: number;
  bodyTilt: number; // degrees
  bodyScaleX: number;
  bodyScaleY: number;

  // 2.5D head/face parallax shift
  faceX: number;
  faceY: number;
  faceTilt: number;

  // Eyes & eyelids
  gazeX: number;
  gazeY: number;
  blink: number; // 0.04..1
  eyeScaleY: number;
  sereneArcOpacity: number; // closed downward serene arc (breathing)
  happyArcOpacity: number; // happy upward crescent arc (greeting/warm peak)

  // Eyebrows (offset from neutral brow origin)
  leftBrowY: number;
  rightBrowY: number;
  leftBrowTilt: number; // degrees
  rightBrowTilt: number; // degrees
  browArch: number; // positive = arched, negative = softer/flat

  // Cheeks
  cheekOpacity: number;
  cheekY: number;

  // Mouth (continuous resting mood + 4-axis visemes)
  mouthSmile: number; // -1 concern .. 0 neutral .. +1 warm smile
  mouthShiftX: number;
  talkMix: number; // 0 = closed ink line, 1 = open filled Headspace mouth
  visemeOpen: number;
  visemeWide: number;
  visemeRound: number;
  visemeNarrow: number;

  // Articulated left & right arms (in 320x320 stage coordinates)
  leftArm: ArmPose;
  rightArm: ArmPose;

  // Concentric Headspace aura rings
  auraScale: number;
  auraOpacity: number;

  // Optional live co-breathing snapshot
  breathing: BreathingSnapshot | null;
};

type MoodTarget = {
  bodyTilt: number;
  bodyY: number;
  faceX: number;
  faceY: number;
  gazeBiasX: number;
  gazeBiasY: number;
  eyeScaleY: number;
  sereneArc: number;
  happyArc: number;
  leftBrowY: number;
  rightBrowY: number;
  leftBrowTilt: number;
  rightBrowTilt: number;
  browArch: number;
  cheekOpacity: number;
  mouthSmile: number;
  mouthShiftX: number;
  leftArm: ArmPose;
  rightArm: ArmPose;
  auraScale: number;
  auraOpacity: number;
};

// Base arm resting posture (classic Headspace calm hands gently poised in front)
// handAngle is a gentle wrist-flex offset (degrees) added to the forearm tangent.
const REST_LEFT_ARM: ArmPose = {
  elbowX: 80,
  elbowY: 204,
  wristX: 132,
  wristY: 192,
  handAngle: 8,
  handSpread: 0.15,
};

const REST_RIGHT_ARM: ArmPose = {
  elbowX: 240,
  elbowY: 204,
  wristX: 188,
  wristY: 192,
  handAngle: -8,
  handSpread: 0.15,
};

const MOOD_TARGETS: Record<AvatarMood, MoodTarget> = {
  calm: {
    bodyTilt: 0,
    bodyY: 0,
    faceX: 0,
    faceY: 0,
    gazeBiasX: 0,
    gazeBiasY: 0,
    eyeScaleY: 1,
    sereneArc: 0,
    happyArc: 0,
    leftBrowY: 0,
    rightBrowY: 0,
    leftBrowTilt: -3,
    rightBrowTilt: 3,
    browArch: 1,
    cheekOpacity: 0.62,
    mouthSmile: 0.55,
    mouthShiftX: 0,
    leftArm: REST_LEFT_ARM,
    rightArm: REST_RIGHT_ARM,
    auraScale: 1,
    auraOpacity: 0.72,
  },
  warm: {
    bodyTilt: -1.8,
    bodyY: -2,
    faceX: 0,
    faceY: -1.5,
    gazeBiasX: 0,
    gazeBiasY: -0.05,
    eyeScaleY: 0.96,
    sereneArc: 0,
    happyArc: 0,
    leftBrowY: -2,
    rightBrowY: -2,
    leftBrowTilt: -6,
    rightBrowTilt: 6,
    browArch: 1.4,
    cheekOpacity: 0.88,
    mouthSmile: 0.95,
    mouthShiftX: 0,
    leftArm: {
      elbowX: 82,
      elbowY: 202,
      wristX: 136,
      wristY: 190,
      handAngle: 6,
      handSpread: 0.3,
    },
    rightArm: {
      elbowX: 242,
      elbowY: 200,
      wristX: 206,
      wristY: 188,
      handAngle: -10,
      handSpread: 0.45,
    },
    auraScale: 1.05,
    auraOpacity: 0.85,
  },
  empathetic: {
    // Matches bottom-left "Mitgefühl" vignette: gentle tilt, upturned inner brows, hand over heart
    bodyTilt: 3.4,
    bodyY: 2,
    faceX: 1.5,
    faceY: 2.5,
    gazeBiasX: 0,
    gazeBiasY: 0.08,
    eyeScaleY: 0.86,
    sereneArc: 0,
    happyArc: 0,
    leftBrowY: -2.2,
    rightBrowY: -2.2,
    leftBrowTilt: -18,
    rightBrowTilt: 18,
    browArch: 0.4,
    cheekOpacity: 0.74,
    mouthSmile: -0.25,
    mouthShiftX: 0,
    leftArm: {
      elbowX: 88,
      elbowY: 212,
      wristX: 112,
      wristY: 222,
      handAngle: 0,
      handSpread: 0.08,
    },
    rightArm: {
      elbowX: 224,
      elbowY: 210,
      wristX: 162,
      wristY: 184,
      handAngle: 12,
      handSpread: 0.22,
    },
    auraScale: 0.98,
    auraOpacity: 0.76,
  },
  listening: {
    // Matches top hero "Hört zu" card: attentive slight lean, open posture, gentle poised hands
    bodyTilt: -2.4,
    bodyY: -1.5,
    faceX: -1.5,
    faceY: -0.5,
    gazeBiasX: -0.06,
    gazeBiasY: 0,
    eyeScaleY: 1.06,
    sereneArc: 0,
    happyArc: 0,
    leftBrowY: -2.2,
    rightBrowY: -2.8,
    leftBrowTilt: -5,
    rightBrowTilt: 4,
    browArch: 1.3,
    cheekOpacity: 0.68,
    mouthSmile: 0.45,
    mouthShiftX: 0,
    leftArm: {
      elbowX: 90,
      elbowY: 202,
      wristX: 138,
      wristY: 192,
      handAngle: 8,
      handSpread: 0.2,
    },
    rightArm: {
      elbowX: 230,
      elbowY: 202,
      wristX: 184,
      wristY: 190,
      handAngle: -8,
      handSpread: 0.2,
    },
    auraScale: 1.04,
    auraOpacity: 0.86,
  },
  thinking: {
    // Matches 3rd "Nachdenken" vignette: head tilt, gaze up-right, asymmetric brows, hand to chin
    bodyTilt: 3.8,
    bodyY: 0,
    faceX: 4.5,
    faceY: -3.5,
    gazeBiasX: 0.42,
    gazeBiasY: -0.45,
    eyeScaleY: 0.92,
    sereneArc: 0,
    happyArc: 0,
    leftBrowY: 0.8,
    rightBrowY: -4.2,
    leftBrowTilt: 6,
    rightBrowTilt: 12,
    browArch: 0.9,
    cheekOpacity: 0.46,
    mouthSmile: -0.08,
    mouthShiftX: 3.2,
    leftArm: {
      elbowX: 90,
      elbowY: 210,
      wristX: 118,
      wristY: 218,
      handAngle: 0,
      handSpread: 0.1,
    },
    rightArm: {
      elbowX: 216,
      elbowY: 206,
      wristX: 176,
      wristY: 152,
      handAngle: 14,
      handSpread: 0.12,
    },
    auraScale: 0.96,
    auraOpacity: 0.62,
  },
  grounding: {
    // Matches 4th "Atmen" vignette: serene closed arc eyes, balanced open rising hands
    bodyTilt: 0,
    bodyY: -1,
    faceX: 0,
    faceY: -1,
    gazeBiasX: 0,
    gazeBiasY: 0,
    eyeScaleY: 0.9,
    sereneArc: 1,
    happyArc: 0,
    leftBrowY: -1,
    rightBrowY: -1,
    leftBrowTilt: -2,
    rightBrowTilt: 2,
    browArch: 0.7,
    cheekOpacity: 0.64,
    mouthSmile: 0.42,
    mouthShiftX: 0,
    leftArm: {
      elbowX: 82,
      elbowY: 208,
      wristX: 54,
      wristY: 176,
      handAngle: -10,
      handSpread: 0.95,
    },
    rightArm: {
      elbowX: 238,
      elbowY: 208,
      wristX: 266,
      wristY: 176,
      handAngle: 10,
      handSpread: 0.95,
    },
    auraScale: 1.08,
    auraOpacity: 0.92,
  },
};

const GESTURE_DURATIONS: Record<AvatarGesture, number> = {
  wave: 1550,
  nod: 1050,
  heart: 2200,
  offer: 1900,
  chin_think: 2100,
  open_hands: 1650,
};

type SpringBank = {
  bodyX: SpringState;
  bodyY: SpringState;
  bodyTilt: SpringState;
  bodyScaleX: SpringState;
  bodyScaleY: SpringState;
  faceX: SpringState;
  faceY: SpringState;
  faceTilt: SpringState;
  gazeX: SpringState;
  gazeY: SpringState;
  eyeScaleY: SpringState;
  sereneArc: SpringState;
  happyArc: SpringState;
  leftBrowY: SpringState;
  rightBrowY: SpringState;
  leftBrowTilt: SpringState;
  rightBrowTilt: SpringState;
  browArch: SpringState;
  cheekOpacity: SpringState;
  mouthSmile: SpringState;
  mouthShiftX: SpringState;
  talkMix: SpringState;
  visemeOpen: SpringState;
  visemeWide: SpringState;
  visemeRound: SpringState;
  visemeNarrow: SpringState;
  lElbowX: SpringState;
  lElbowY: SpringState;
  lWristX: SpringState;
  lWristY: SpringState;
  lHandAngle: SpringState;
  lHandSpread: SpringState;
  rElbowX: SpringState;
  rElbowY: SpringState;
  rWristX: SpringState;
  rWristY: SpringState;
  rHandAngle: SpringState;
  rHandSpread: SpringState;
  auraScale: SpringState;
  auraOpacity: SpringState;
};

export type LioRigEngine = {
  springs: SpringBank;
  blink: BlinkScheduler;
  lastTime: number;
};

export function createLioRigEngine(now = 0): LioRigEngine {
  return {
    blink: createBlinkScheduler(now),
    lastTime: now,
    springs: {
      bodyX: createSpring(0),
      bodyY: createSpring(0),
      bodyTilt: createSpring(0),
      bodyScaleX: createSpring(1),
      bodyScaleY: createSpring(1),
      faceX: createSpring(0),
      faceY: createSpring(0),
      faceTilt: createSpring(0),
      gazeX: createSpring(0),
      gazeY: createSpring(0),
      eyeScaleY: createSpring(1),
      sereneArc: createSpring(0),
      happyArc: createSpring(0),
      leftBrowY: createSpring(0),
      rightBrowY: createSpring(0),
      leftBrowTilt: createSpring(-3),
      rightBrowTilt: createSpring(3),
      browArch: createSpring(1),
      cheekOpacity: createSpring(0.62),
      mouthSmile: createSpring(0.55),
      mouthShiftX: createSpring(0),
      talkMix: createSpring(0),
      visemeOpen: createSpring(0),
      visemeWide: createSpring(0),
      visemeRound: createSpring(0),
      visemeNarrow: createSpring(0),
      lElbowX: createSpring(REST_LEFT_ARM.elbowX),
      lElbowY: createSpring(REST_LEFT_ARM.elbowY),
      lWristX: createSpring(REST_LEFT_ARM.wristX),
      lWristY: createSpring(REST_LEFT_ARM.wristY),
      lHandAngle: createSpring(REST_LEFT_ARM.handAngle),
      lHandSpread: createSpring(REST_LEFT_ARM.handSpread),
      rElbowX: createSpring(REST_RIGHT_ARM.elbowX),
      rElbowY: createSpring(REST_RIGHT_ARM.elbowY),
      rWristX: createSpring(REST_RIGHT_ARM.wristX),
      rWristY: createSpring(REST_RIGHT_ARM.wristY),
      rHandAngle: createSpring(REST_RIGHT_ARM.handAngle),
      rHandSpread: createSpring(REST_RIGHT_ARM.handSpread),
      auraScale: createSpring(1),
      auraOpacity: createSpring(0.72),
    },
  };
}

export type RigStepInput = {
  now: number;
  mood: AvatarMood;
  activity: AvatarActivity;
  gesture: AvatarGestureEvent | null;
  visemes: AvatarVisemeWeights;
  gaze: AvatarGaze;
  micLevel: number;
  breathingStartedAt: number | null;
  reducedMotion: boolean;
};

/**
 * Advances the spring-physics Headspace character rig by one frame.
 * Layers: Base Mood -> Continuous Activity -> Breathing -> One-Shot Gestures -> Gaze & Speech.
 */
export function stepLioRig(engine: LioRigEngine, input: RigStepInput): RigPose {
  const dt = engine.lastTime === 0 ? 1 / 60 : (input.now - engine.lastTime) / 1000;
  engine.lastTime = input.now;

  const {
    now,
    mood,
    activity,
    gesture,
    visemes,
    gaze,
    micLevel,
    breathingStartedAt,
    reducedMotion,
  } = input;
  const s = engine.springs;
  const t = now / 1000;

  // Crisis stillness overrides playful motion cleanly
  const isCrisis = activity === "crisis_still";
  const effectiveMood: AvatarMood = isCrisis
    ? "calm"
    : activity === "breathing"
      ? "grounding"
      : mood;
  const target = MOOD_TARGETS[effectiveMood];

  // 1. Breathing cycle (idle organic 4.5s breath vs guided 4-4-6 co-breathing)
  let breathing: BreathingSnapshot | null = null;
  let breathWave = Math.sin(t * 1.38) * 0.5 + 0.5; // 0..1 gentle ~4.5s cycle
  if (activity === "breathing" && breathingStartedAt !== null) {
    breathing = sampleCoBreathing(now - breathingStartedAt);
    breathWave = breathing.expansion;
  }
  const breathAmt = reducedMotion || isCrisis ? 0.12 : 1;

  // 2. Compute macro body/face targets
  const isCoBreathing = activity === "breathing";
  const idleSway = reducedMotion || isCrisis ? 0 : Math.sin(t * 0.62) * 1.1;
  let bodyXTarget = idleSway * 0.8;
  let bodyYTarget = target.bodyY - (isCoBreathing ? breathWave * 9 : breathWave * 2.4) * breathAmt;
  let bodyTiltTarget = target.bodyTilt + idleSway * 0.65;
  let bodyScaleXTarget = 1 + (isCoBreathing ? breathWave * 0.052 : breathWave * 0.015) * breathAmt;
  let bodyScaleYTarget = 1 + (isCoBreathing ? breathWave * 0.045 : breathWave * 0.018) * breathAmt;

  // Listening lean-in & mic voice responsiveness
  const activeListen = activity === "listening" && !isCrisis;
  const micBoost = activeListen ? clamp(micLevel, 0, 1) : 0;
  if (activeListen) {
    bodyScaleXTarget += 0.018 + micBoost * 0.02;
    bodyScaleYTarget += 0.018 + micBoost * 0.02;
    bodyYTarget -= 2.2 + micBoost * 2.5;
  }

  // Speaking micro-emphasis beats (warm conversational head & posture rhythm)
  const isSpeaking = activity === "speaking" && !isCrisis;
  const voiceEnergy = isSpeaking ? clamp(visemes.energy, 0, 1) : 0;
  const speakHeadBob = isSpeaking && !reducedMotion ? Math.sin(t * 5.2) * voiceEnergy * 2.4 : 0;
  const speakTilt = isSpeaking && !reducedMotion ? Math.sin(t * 2.1 + 0.4) * voiceEnergy * 2.6 : 0;

  bodyTiltTarget += speakTilt;

  // 3. Gaze & 2.5D head-turn parallax
  const idleGaze = reducedMotion || isCrisis ? { x: 0, y: 0 } : sampleIdleGaze(now);
  const pointerX = reducedMotion || isCrisis ? 0 : clamp(gaze.x, -1, 1);
  const pointerY = reducedMotion || isCrisis ? 0 : clamp(gaze.y, -1, 1);
  const pointerActive = Math.abs(pointerX) + Math.abs(pointerY) > 0.04;

  let gazeTargetX = clamp(target.gazeBiasX + (pointerActive ? pointerX * 0.72 : idleGaze.x), -1, 1);
  let gazeTargetY = clamp(target.gazeBiasY + (pointerActive ? pointerY * 0.58 : idleGaze.y), -1, 1);

  // During thinking, let eyes drift thoughtfully upward
  if (activity === "thinking" && !pointerActive && !reducedMotion) {
    gazeTargetX = 0.45 + Math.sin(t * 0.9) * 0.16;
    gazeTargetY = -0.42 + Math.cos(t * 0.7) * 0.08;
  }

  let faceXTarget = target.faceX + gazeTargetX * 5.2;
  let faceYTarget = target.faceY + gazeTargetY * 3.4 + speakHeadBob - breathWave * 1.6 * breathAmt;
  let faceTiltTarget = bodyTiltTarget * 0.55;

  let eyeScaleYTarget = target.eyeScaleY;
  let sereneArcTarget = target.sereneArc;
  let happyArcTarget = target.happyArc;
  let leftBrowYTarget = target.leftBrowY - voiceEnergy * 2.4;
  let rightBrowYTarget = target.rightBrowY - voiceEnergy * 2.4;
  let leftBrowTiltTarget = target.leftBrowTilt;
  let rightBrowTiltTarget = target.rightBrowTilt;
  let browArchTarget = target.browArch + voiceEnergy * 0.35;
  let cheekOpacityTarget = target.cheekOpacity + voiceEnergy * 0.1;
  let mouthSmileTarget = target.mouthSmile;
  let mouthShiftXTarget = target.mouthShiftX;

  // 4. Articulated arm targets (copied so we can modulate cleanly)
  const leftArm: ArmPose = { ...target.leftArm };
  const rightArm: ArmPose = { ...target.rightArm };

  // Subtle breathing float on resting hands
  const armBreathLift = (isCoBreathing ? breathWave * 28 : breathWave * 3.6) * breathAmt;
  leftArm.wristY -= armBreathLift;
  rightArm.wristY -= armBreathLift;
  leftArm.elbowY -= armBreathLift * 0.45;
  rightArm.elbowY -= armBreathLift * 0.45;

  if (isCoBreathing) {
    // Expand arms gracefully outward on inhale, settle inward on exhale
    const spreadOut = breathWave * 16 * breathAmt;
    leftArm.wristX -= spreadOut;
    rightArm.wristX += spreadOut;
    leftArm.handAngle = lerp(0, -16, breathWave);
    rightArm.handAngle = lerp(0, 16, breathWave);
    leftArm.handSpread = lerp(0.35, 1, breathWave);
    rightArm.handSpread = lerp(0.35, 1, breathWave);
  } else if (isSpeaking && effectiveMood !== "empathetic") {
    // Conversational open-hand gesture matching the "Spricht" vignette!
    const beat = reducedMotion ? 0 : Math.sin(t * 4.4) * voiceEnergy;
    rightArm.elbowX = lerp(rightArm.elbowX, 232, 0.78);
    rightArm.elbowY = lerp(rightArm.elbowY, 206, 0.78);
    rightArm.wristX = lerp(rightArm.wristX, 260 + beat * 5, 0.85);
    rightArm.wristY = lerp(rightArm.wristY, 174 - voiceEnergy * 10 - beat * 6, 0.85);
    rightArm.handAngle = lerp(rightArm.handAngle, -10 + beat * 9, 0.85);
    rightArm.handSpread = lerp(rightArm.handSpread, 0.88, 0.85);
  }

  // 5. Aura rings
  let auraScaleTarget =
    target.auraScale +
    (isCoBreathing ? (breathWave - 0.35) * 0.28 : breathWave * 0.03) * breathAmt +
    voiceEnergy * 0.07 +
    micBoost * 0.09;
  let auraOpacityTarget =
    target.auraOpacity +
    (isCoBreathing ? breathWave * 0.2 : 0) +
    voiceEnergy * 0.14 +
    micBoost * 0.18;

  // 6. Layer One-Shot Gestures with smooth attack & release envelope!
  if (gesture && !isCrisis) {
    const duration = GESTURE_DURATIONS[gesture.kind];
    const elapsed = now - gesture.startedAt;
    if (elapsed >= 0 && elapsed < duration) {
      const p = elapsed / duration;
      // Smooth bell envelope: fast-ease in (0..0.18), hold, gentle settle out (0.72..1)
      const env = smoothstep(0, 0.18, p) * (1 - smoothstep(0.72, 1, p));
      const motionEnv = reducedMotion ? env * 0.3 : env;

      switch (gesture.kind) {
        case "wave": {
          const waveOsc = Math.sin(p * Math.PI * 5.5);
          bodyTiltTarget = lerp(bodyTiltTarget, -4.5 + waveOsc * 1.2, motionEnv);
          happyArcTarget = Math.max(happyArcTarget, env * 0.92);
          mouthSmileTarget = Math.max(mouthSmileTarget, 0.95);
          cheekOpacityTarget = Math.max(cheekOpacityTarget, 0.92);
          rightArm.elbowX = lerp(rightArm.elbowX, 240, env);
          rightArm.elbowY = lerp(rightArm.elbowY, 186, env);
          rightArm.wristX = lerp(rightArm.wristX, 264 + waveOsc * 14, env);
          rightArm.wristY = lerp(rightArm.wristY, 126 + Math.abs(waveOsc) * 5, env);
          rightArm.handAngle = lerp(rightArm.handAngle, waveOsc * 26, env);
          rightArm.handSpread = lerp(rightArm.handSpread, 0.96, env);
          break;
        }
        case "nod": {
          // Two calm, validating slow nods (Meta Muse active listening feel)
          const nodWave = Math.sin(p * Math.PI * 4) * (1 - p * 0.35);
          faceYTarget += nodWave * 7.5 * motionEnv;
          bodyYTarget += Math.max(0, nodWave) * 2.5 * motionEnv;
          bodyTiltTarget += nodWave * 1.4 * motionEnv;
          mouthSmileTarget = lerp(mouthSmileTarget, 0.65, env * 0.6);
          break;
        }
        case "heart": {
          bodyTiltTarget = lerp(bodyTiltTarget, 3.6, motionEnv);
          faceYTarget += 2.2 * motionEnv;
          leftBrowTiltTarget = lerp(leftBrowTiltTarget, -18, env);
          rightBrowTiltTarget = lerp(rightBrowTiltTarget, 18, env);
          rightArm.elbowX = lerp(rightArm.elbowX, 224, env);
          rightArm.elbowY = lerp(rightArm.elbowY, 210, env);
          rightArm.wristX = lerp(rightArm.wristX, 160, env);
          rightArm.wristY = lerp(rightArm.wristY, 182, env);
          rightArm.handAngle = lerp(rightArm.handAngle, 12, env);
          rightArm.handSpread = lerp(rightArm.handSpread, 0.24, env);
          break;
        }
        case "offer": {
          bodyTiltTarget = lerp(bodyTiltTarget, -2.5, motionEnv);
          mouthSmileTarget = lerp(mouthSmileTarget, 0.78, env);
          rightArm.elbowX = lerp(rightArm.elbowX, 234, env);
          rightArm.elbowY = lerp(rightArm.elbowY, 206, env);
          rightArm.wristX = lerp(rightArm.wristX, 264, env);
          rightArm.wristY = lerp(rightArm.wristY, 174, env);
          rightArm.handAngle = lerp(rightArm.handAngle, -14, env);
          rightArm.handSpread = lerp(rightArm.handSpread, 0.95, env);
          auraScaleTarget += 0.05 * env;
          break;
        }
        case "chin_think": {
          bodyTiltTarget = lerp(bodyTiltTarget, 4.2, motionEnv);
          faceXTarget = lerp(faceXTarget, 4.5, env);
          faceYTarget = lerp(faceYTarget, -3.5, env);
          gazeTargetX = lerp(gazeTargetX, 0.48, env);
          gazeTargetY = lerp(gazeTargetY, -0.45, env);
          rightArm.elbowX = lerp(rightArm.elbowX, 216, env);
          rightArm.elbowY = lerp(rightArm.elbowY, 206, env);
          rightArm.wristX = lerp(rightArm.wristX, 176, env);
          rightArm.wristY = lerp(rightArm.wristY, 152, env);
          rightArm.handAngle = lerp(rightArm.handAngle, 14, env);
          rightArm.handSpread = lerp(rightArm.handSpread, 0.14, env);
          break;
        }
        case "open_hands": {
          const gentleLift = Math.sin(p * Math.PI) * 8;
          leftArm.elbowX = lerp(leftArm.elbowX, 84, env);
          leftArm.elbowY = lerp(leftArm.elbowY, 206, env);
          leftArm.wristX = lerp(leftArm.wristX, 58, env);
          leftArm.wristY = lerp(leftArm.wristY, 182 - gentleLift, env);
          leftArm.handAngle = lerp(leftArm.handAngle, -10, env);
          leftArm.handSpread = lerp(leftArm.handSpread, 0.86, env);

          rightArm.elbowX = lerp(rightArm.elbowX, 236, env);
          rightArm.elbowY = lerp(rightArm.elbowY, 206, env);
          rightArm.wristX = lerp(rightArm.wristX, 262, env);
          rightArm.wristY = lerp(rightArm.wristY, 182 - gentleLift, env);
          rightArm.handAngle = lerp(rightArm.handAngle, 10, env);
          rightArm.handSpread = lerp(rightArm.handSpread, 0.86, env);
          break;
        }
      }
    }
  }

  // 7. Viseme & talking blend targets
  const talkMixTarget = isSpeaking ? clamp(visemes.open * 1.45 + visemes.energy * 0.9, 0, 1) : 0;

  // 8. Step all damped springs (organic responsiveness: softer for body, crisp for face/visemes!)
  const bodyK = 42;
  const bodyD = 12.5;
  const faceK = 78;
  const faceD = 15.5;
  const armK = 54;
  const armD = 13;
  const mouthK = 220;
  const mouthD = 24;

  const blink = reducedMotion || isCoBreathing ? 1 : sampleBlink(engine.blink, now);

  return {
    bodyX: stepSpring(s.bodyX, bodyXTarget, bodyK, bodyD, dt),
    bodyY: stepSpring(s.bodyY, bodyYTarget, bodyK, bodyD, dt),
    bodyTilt: stepSpring(s.bodyTilt, bodyTiltTarget, bodyK, bodyD, dt),
    bodyScaleX: stepSpring(s.bodyScaleX, bodyScaleXTarget, bodyK, bodyD, dt),
    bodyScaleY: stepSpring(s.bodyScaleY, bodyScaleYTarget, bodyK, bodyD, dt),

    faceX: stepSpring(s.faceX, faceXTarget, faceK, faceD, dt),
    faceY: stepSpring(s.faceY, faceYTarget, faceK, faceD, dt),
    faceTilt: stepSpring(s.faceTilt, faceTiltTarget, faceK, faceD, dt),

    gazeX: stepSpring(s.gazeX, gazeTargetX, 95, 17, dt),
    gazeY: stepSpring(s.gazeY, gazeTargetY, 95, 17, dt),
    blink,
    eyeScaleY: stepSpring(s.eyeScaleY, eyeScaleYTarget, faceK, faceD, dt),
    sereneArcOpacity: clamp(stepSpring(s.sereneArc, sereneArcTarget, 65, 15, dt), 0, 1),
    happyArcOpacity: clamp(stepSpring(s.happyArc, happyArcTarget, 65, 15, dt), 0, 1),

    leftBrowY: stepSpring(s.leftBrowY, leftBrowYTarget, faceK, faceD, dt),
    rightBrowY: stepSpring(s.rightBrowY, rightBrowYTarget, faceK, faceD, dt),
    leftBrowTilt: stepSpring(s.leftBrowTilt, leftBrowTiltTarget, faceK, faceD, dt),
    rightBrowTilt: stepSpring(s.rightBrowTilt, rightBrowTiltTarget, faceK, faceD, dt),
    browArch: stepSpring(s.browArch, browArchTarget, faceK, faceD, dt),

    cheekOpacity: clamp(stepSpring(s.cheekOpacity, cheekOpacityTarget, 55, 14, dt), 0, 1),
    cheekY: -Math.max(0, s.mouthSmile.value) * 1.4 - s.visemeWide.value * 1.2,

    mouthSmile: stepSpring(s.mouthSmile, mouthSmileTarget, 68, 15, dt),
    mouthShiftX: stepSpring(s.mouthShiftX, mouthShiftXTarget, 68, 15, dt),
    talkMix: clamp(stepSpring(s.talkMix, talkMixTarget, mouthK, mouthD, dt), 0, 1),
    visemeOpen: clamp(
      stepSpring(s.visemeOpen, isSpeaking ? visemes.open : 0, mouthK, mouthD, dt),
      0,
      1,
    ),
    visemeWide: clamp(
      stepSpring(s.visemeWide, isSpeaking ? visemes.wide : 0, mouthK, mouthD, dt),
      0,
      1,
    ),
    visemeRound: clamp(
      stepSpring(s.visemeRound, isSpeaking ? visemes.round : 0, mouthK, mouthD, dt),
      0,
      1,
    ),
    visemeNarrow: clamp(
      stepSpring(s.visemeNarrow, isSpeaking ? visemes.narrow : 0, mouthK, mouthD, dt),
      0,
      1,
    ),

    leftArm: {
      elbowX: stepSpring(s.lElbowX, leftArm.elbowX, armK, armD, dt),
      elbowY: stepSpring(s.lElbowY, leftArm.elbowY, armK, armD, dt),
      wristX: stepSpring(s.lWristX, leftArm.wristX, armK, armD, dt),
      wristY: stepSpring(s.lWristY, leftArm.wristY, armK, armD, dt),
      handAngle: stepSpring(s.lHandAngle, leftArm.handAngle, armK, armD, dt),
      handSpread: clamp(stepSpring(s.lHandSpread, leftArm.handSpread, armK, armD, dt), 0, 1),
    },
    rightArm: {
      elbowX: stepSpring(s.rElbowX, rightArm.elbowX, armK, armD, dt),
      elbowY: stepSpring(s.rElbowY, rightArm.elbowY, armK, armD, dt),
      wristX: stepSpring(s.rWristX, rightArm.wristX, armK, armD, dt),
      wristY: stepSpring(s.rWristY, rightArm.wristY, armK, armD, dt),
      handAngle: stepSpring(s.rHandAngle, rightArm.handAngle, armK, armD, dt),
      handSpread: clamp(stepSpring(s.rHandSpread, rightArm.handSpread, armK, armD, dt), 0, 1),
    },

    auraScale: stepSpring(s.auraScale, auraScaleTarget, 28, 10, dt),
    auraOpacity: clamp(stepSpring(s.auraOpacity, auraOpacityTarget, 28, 10, dt), 0, 1),
    breathing,
  };
}

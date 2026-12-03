import { useEffect, useId, useRef } from "react";
import type { AvatarRendererProps, BreathingSnapshot } from "./avatar-contract";
import { clamp, lerp } from "./avatar-physics";
import { createLioRigEngine, stepLioRig, type LioRigEngine, type RigPose } from "./lio-rig-solver";

type LioSvgRendererProps = AvatarRendererProps & {
  /** Optional callback firing only when breathing phase/seconds change (for UI caption) */
  onBreathingTick?: (snapshot: BreathingSnapshot | null) => void;
};

const BODY_PATH =
  "M 160,58 C 200,58 214,82 220,122 C 226,162 240,192 236,226 C 232,254 204,268 160,268 C 116,268 88,254 84,226 C 80,192 94,162 100,122 C 106,82 120,58 160,58 Z";

const SAGE_BAND_PATH =
  "M 70,234 C 110,248 152,238 184,218 C 208,204 230,206 254,216 L 254,280 L 70,280 Z";

const DEEP_BASE_PATH =
  "M 70,252 C 116,262 164,254 200,236 C 220,225 236,224 254,230 L 254,280 L 70,280 Z";

function fmt(n: number): string {
  return n.toFixed(2);
}

function browPath(arch: number): string {
  const peak = -3.4 - arch * 2.2;
  return `M -9.5,0.8 Q 0,${fmt(peak)} 9.5,0.8`;
}

function closedMouthPath(smile: number, shiftX: number): string {
  const halfW = lerp(10.5, 13.5, clamp((smile + 1) / 2, 0, 1));
  const cornerY = lerp(2.2, -3.2, clamp((smile + 1) / 2, 0, 1));
  const controlY = lerp(-2.2, 6.2, clamp((smile + 1) / 2, 0, 1));
  return `M ${fmt(-halfW + shiftX)},${fmt(cornerY)} Q ${fmt(shiftX)},${fmt(controlY)} ${fmt(halfW + shiftX)},${fmt(cornerY)}`;
}

/**
 * Generates an organic Headspace open-mouth shape driven by 4 continuous viseme weights
 * (open, wide, round, narrow), plus an inner tongue curve clipped to the cavity.
 */
function openMouthPaths(pose: RigPose): { outer: string; tongue: string } {
  const { visemeOpen, visemeWide, visemeRound, visemeNarrow, mouthSmile, mouthShiftX } = pose;
  const cx = mouthShiftX;
  const halfW = clamp(9.2 + visemeWide * 6.2 - visemeRound * 4.4 - visemeNarrow * 1.4, 5.4, 16);
  const topY = -2.2 - visemeRound * 1.4;
  const bottomY = clamp(
    2.2 + visemeOpen * 13.8 * (1 - visemeNarrow * 0.52) + visemeRound * 2.4,
    3.2,
    17.5,
  );
  // Subtle smile lift at corners when happy/warm
  const cornerLift = clamp(mouthSmile, -0.4, 1) * 1.6;
  const topCtrlY = topY + (visemeRound > 0.45 ? -2.2 : 1.0 - cornerLift * 0.5);
  const botCtrlY = bottomY + 2.4;

  const outer = [
    `M ${fmt(cx - halfW)},${fmt(topY - cornerLift * 0.4)}`,
    `Q ${fmt(cx)},${fmt(topCtrlY)} ${fmt(cx + halfW)},${fmt(topY - cornerLift * 0.4)}`,
    `C ${fmt(cx + halfW * 1.02)},${fmt(lerp(topY, bottomY, 0.72))} ${fmt(cx + halfW * 0.62)},${fmt(botCtrlY)} ${fmt(cx)},${fmt(botCtrlY)}`,
    `C ${fmt(cx - halfW * 0.62)},${fmt(botCtrlY)} ${fmt(cx - halfW * 1.02)},${fmt(lerp(topY, bottomY, 0.72))} ${fmt(cx - halfW)},${fmt(topY - cornerLift * 0.4)}`,
    "Z",
  ].join(" ");

  // Soft warm tongue peek nestled inside the lower jaw
  const tongueTop = lerp(topY + 4, bottomY - 3.6, 0.58);
  const tongueW = halfW * 0.74;
  const tongue = `M ${fmt(cx - tongueW)},${fmt(bottomY + 3)} Q ${fmt(cx)},${fmt(tongueTop)} ${fmt(cx + tongueW)},${fmt(bottomY + 3)} Z`;

  return { outer, tongue };
}

/**
 * Computes a clean Headspace organic arm tube + warm inner-seam crease from shoulder -> elbow -> wrist.
 */
function armPaths(
  shoulderX: number,
  shoulderY: number,
  elbowX: number,
  elbowY: number,
  wristX: number,
  wristY: number,
  side: -1 | 1,
): { tube: string; crease: string } {
  const tube = `M ${fmt(shoulderX)},${fmt(shoulderY)} Q ${fmt(elbowX)},${fmt(elbowY)} ${fmt(wristX)},${fmt(wristY)}`;
  // Warm terracotta fold along the inner shoulder/armpit crease — authentic to our target illustration
  const cStartX = shoulderX - side * 1.5;
  const cStartY = shoulderY + 14;
  const cMidX = lerp(shoulderX, elbowX, 0.62) - side * 5.5;
  const cMidY = lerp(shoulderY, elbowY, 0.62) + 8;
  const cEndX = lerp(elbowX, wristX, 0.42) - side * 2;
  const cEndY = lerp(elbowY, wristY, 0.42) + 6.5;
  const crease = `M ${fmt(cStartX)},${fmt(cStartY)} Q ${fmt(cMidX)},${fmt(cMidY)} ${fmt(cEndX)},${fmt(cEndY)}`;
  return { tube, crease };
}

/**
 * Hand silhouette whose +X axis extends forward from the wrist along the forearm tangent.
 * Uses a clean 2-pass Headspace editorial style: warm terracotta outline behind the golden-ochre fill
 * so hands read with crisp clarity both in front of the torso AND extended into open air!
 */
function HandGraphic({
  flipRef,
  spreadRef,
}: {
  flipRef: (el: SVGGElement | null) => void;
  spreadRef: (el: SVGGElement | null) => void;
}) {
  return (
    <g ref={flipRef}>
      {/* Layer 1: Soft warm terracotta contour behind palm & fingers */}
      <g
        fill="var(--lio-arm-crease)"
        stroke="var(--lio-arm-crease)"
        strokeWidth="4.2"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.88"
      >
        <ellipse cx="4" cy="0" rx="10.5" ry="9" />
        <rect x="-2" y="-11.5" width="11.5" height="4.8" rx="2.4" transform="rotate(-34 2 -9)" />
        <rect x="6" y="-8" width="15" height="4.8" rx="2.4" transform="rotate(-12 6 -6)" />
        <rect x="8" y="-2.6" width="16.5" height="4.9" rx="2.45" />
        <rect x="6.5" y="2.8" width="14.2" height="4.7" rx="2.35" transform="rotate(11 6.5 5)" />
      </g>
      {/* Layer 2: Crisp golden-ochre hand fill seamlessly merging into the forearm */}
      <ellipse cx="3.5" cy="0" rx="11" ry="9.4" fill="var(--lio-body)" />
      <g ref={spreadRef}>
        <rect
          x="-2"
          y="-11.5"
          width="11.5"
          height="4.8"
          rx="2.4"
          fill="var(--lio-body)"
          transform="rotate(-34 2 -9)"
        />
        <rect
          x="6"
          y="-8"
          width="15"
          height="4.8"
          rx="2.4"
          fill="var(--lio-body)"
          transform="rotate(-12 6 -6)"
        />
        <rect x="8" y="-2.6" width="16.5" height="4.9" rx="2.45" fill="var(--lio-body)" />
        <rect
          x="6.5"
          y="2.8"
          width="14.2"
          height="4.7"
          rx="2.35"
          fill="var(--lio-body)"
          transform="rotate(11 6.5 5)"
        />
        {/* Clean inner finger-separation creases */}
        <path
          d="M 9.5,-2.8 L 19.5,-3.6 M 10,2.4 L 18.8,3"
          fill="none"
          stroke="var(--lio-arm-crease)"
          strokeWidth="1.9"
          strokeLinecap="round"
          opacity="0.82"
        />
      </g>
    </g>
  );
}

/**
 * 60fps Headspace-style procedural 2D vector renderer for Lio.
 * Mutates SVG transforms/paths directly in requestAnimationFrame so React never re-renders per frame.
 */
export function LioSvgRenderer({
  mood,
  activity,
  gesture,
  visemes,
  gaze,
  micLevel,
  breathingStartedAt,
  variant = "stage",
  label = "Lio, dein ruhiger Begleiter",
  className,
  onBreathingTick,
}: LioSvgRendererProps) {
  const uid = useId().replace(/:/g, "");
  const bodyClipId = `lio-body-clip-${uid}`;
  const grainId = `lio-grain-${uid}`;
  const mouthClipId = `lio-mouth-clip-${uid}`;

  // Store latest React props in a ref via effect so the 60fps rAF loop reads them cleanly
  const latestProps = useRef({
    mood,
    activity,
    gesture,
    breathingStartedAt,
    onBreathingTick,
  });
  useEffect(() => {
    latestProps.current = { mood, activity, gesture, breathingStartedAt, onBreathingTick };
  }, [activity, breathingStartedAt, gesture, mood, onBreathingTick]);

  const rigRef = useRef<LioRigEngine | null>(null);
  const autoBreathOrigin = useRef<number | null>(null);
  const lastBreathingKey = useRef<string>("");

  // Direct SVG element refs for zero-overhead 60fps animation
  const auraOuterRef = useRef<SVGCircleElement>(null);
  const auraRingRef = useRef<SVGCircleElement>(null);
  const auraInnerRef = useRef<SVGCircleElement>(null);
  const shadowRef = useRef<SVGEllipseElement>(null);
  const bodyGroupRef = useRef<SVGGElement>(null);
  const faceGroupRef = useRef<SVGGElement>(null);
  const noseRef = useRef<SVGPathElement>(null);
  const leftCheekRef = useRef<SVGEllipseElement>(null);
  const rightCheekRef = useRef<SVGEllipseElement>(null);
  const leftEyeGroupRef = useRef<SVGGElement>(null);
  const rightEyeGroupRef = useRef<SVGGElement>(null);
  const leftPupilRef = useRef<SVGEllipseElement>(null);
  const rightPupilRef = useRef<SVGEllipseElement>(null);
  const leftSereneRef = useRef<SVGPathElement>(null);
  const rightSereneRef = useRef<SVGPathElement>(null);
  const leftHappyRef = useRef<SVGPathElement>(null);
  const rightHappyRef = useRef<SVGPathElement>(null);
  const leftBrowGroupRef = useRef<SVGGElement>(null);
  const rightBrowGroupRef = useRef<SVGGElement>(null);
  const leftBrowPathRef = useRef<SVGPathElement>(null);
  const rightBrowPathRef = useRef<SVGPathElement>(null);
  const closedMouthRef = useRef<SVGPathElement>(null);
  const openMouthGroupRef = useRef<SVGGElement>(null);
  const openMouthClipPathRef = useRef<SVGPathElement>(null);
  const openMouthFillRef = useRef<SVGPathElement>(null);
  const openMouthTongueRef = useRef<SVGPathElement>(null);
  const leftArmOutlineRef = useRef<SVGPathElement>(null);
  const leftArmTubeRef = useRef<SVGPathElement>(null);
  const leftArmCreaseRef = useRef<SVGPathElement>(null);
  const leftHandGroupRef = useRef<SVGGElement>(null);
  const leftFlipRef = useRef<SVGGElement | null>(null);
  const leftFingersRef = useRef<SVGGElement | null>(null);
  const rightArmOutlineRef = useRef<SVGPathElement>(null);
  const rightArmTubeRef = useRef<SVGPathElement>(null);
  const rightArmCreaseRef = useRef<SVGPathElement>(null);
  const rightHandGroupRef = useRef<SVGGElement>(null);
  const rightFlipRef = useRef<SVGGElement | null>(null);
  const rightFingersRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frameId = 0;

    const applyPose = (pose: RigPose) => {
      // 1. Concentric Headspace aura rings
      if (auraOuterRef.current && auraRingRef.current && auraInnerRef.current) {
        auraOuterRef.current.setAttribute("r", fmt(112 * pose.auraScale));
        auraOuterRef.current.setAttribute("opacity", fmt(pose.auraOpacity * 0.55));
        auraRingRef.current.setAttribute("r", fmt(92 * (0.98 + (pose.auraScale - 1) * 0.85)));
        auraRingRef.current.setAttribute("opacity", fmt(pose.auraOpacity * 0.78));
        auraInnerRef.current.setAttribute("r", fmt(72 * (0.98 + (pose.auraScale - 1) * 0.65)));
        auraInnerRef.current.setAttribute("opacity", fmt(pose.auraOpacity * 0.45));
      }

      // 2. Soft floor contact shadow
      if (shadowRef.current) {
        const shadowScale = clamp(1 - -pose.bodyY * 0.012, 0.86, 1.06);
        shadowRef.current.setAttribute("rx", fmt(68 * shadowScale * pose.bodyScaleX));
        shadowRef.current.setAttribute("cx", fmt(160 + pose.bodyX * 0.4));
      }

      // 3. Torso group transform (anchored around lower center (160, 250) so breathing expands upward naturally!)
      if (bodyGroupRef.current) {
        bodyGroupRef.current.setAttribute(
          "transform",
          `translate(${fmt(160 + pose.bodyX)}, ${fmt(250 + pose.bodyY)}) rotate(${fmt(pose.bodyTilt)}) scale(${fmt(pose.bodyScaleX)}, ${fmt(pose.bodyScaleY)}) translate(-160, -250)`,
        );
      }

      // 4. 2.5D Face group parallax
      if (faceGroupRef.current) {
        faceGroupRef.current.setAttribute(
          "transform",
          `translate(${fmt(160 + pose.faceX)}, ${fmt(115 + pose.faceY)}) rotate(${fmt(pose.faceTilt)})`,
        );
      }

      // Signature Headspace curved nose gets extra 2.5D parallax shift!
      if (noseRef.current) {
        noseRef.current.setAttribute(
          "transform",
          `translate(${fmt(pose.faceX * 0.34 + pose.gazeX * 1.4)}, ${fmt(pose.faceY * 0.14 + pose.gazeY * 0.7)})`,
        );
      }

      // 5. Cheeks
      if (leftCheekRef.current && rightCheekRef.current) {
        const op = fmt(pose.cheekOpacity);
        const cy = fmt(13 + pose.cheekY);
        leftCheekRef.current.setAttribute("opacity", op);
        leftCheekRef.current.setAttribute("cy", cy);
        rightCheekRef.current.setAttribute("opacity", op);
        rightCheekRef.current.setAttribute("cy", cy);
      }

      // 6. Eyes (open dots vs serene breathing arcs vs happy greeting arcs)
      const arcCover = clamp(pose.sereneArcOpacity + pose.happyArcOpacity, 0, 1);
      const dotOpacity = clamp(1 - arcCover * 1.15, 0, 1);
      const eyeYScale = clamp(pose.blink * pose.eyeScaleY, 0.04, 1.15);
      const pupilDx = pose.gazeX * 2.5;
      const pupilDy = pose.gazeY * 2.1;

      if (leftEyeGroupRef.current && rightEyeGroupRef.current) {
        leftEyeGroupRef.current.setAttribute(
          "transform",
          `translate(-21, 1) scale(1, ${fmt(eyeYScale)})`,
        );
        leftEyeGroupRef.current.setAttribute("opacity", fmt(dotOpacity));
        rightEyeGroupRef.current.setAttribute(
          "transform",
          `translate(21, 1) scale(1, ${fmt(eyeYScale)})`,
        );
        rightEyeGroupRef.current.setAttribute("opacity", fmt(dotOpacity));
      }

      if (leftPupilRef.current && rightPupilRef.current) {
        leftPupilRef.current.setAttribute("cx", fmt(pupilDx));
        leftPupilRef.current.setAttribute("cy", fmt(pupilDy));
        rightPupilRef.current.setAttribute("cx", fmt(pupilDx));
        rightPupilRef.current.setAttribute("cy", fmt(pupilDy));
      }

      if (leftSereneRef.current && rightSereneRef.current) {
        const op = fmt(pose.sereneArcOpacity);
        leftSereneRef.current.setAttribute("opacity", op);
        rightSereneRef.current.setAttribute("opacity", op);
      }

      if (leftHappyRef.current && rightHappyRef.current) {
        const op = fmt(pose.happyArcOpacity * (1 - pose.sereneArcOpacity));
        leftHappyRef.current.setAttribute("opacity", op);
        rightHappyRef.current.setAttribute("opacity", op);
      }

      // 7. Expressive Eyebrows
      const bPath = browPath(pose.browArch);
      if (leftBrowGroupRef.current && leftBrowPathRef.current) {
        leftBrowGroupRef.current.setAttribute(
          "transform",
          `translate(-21, ${fmt(-13 + pose.leftBrowY)}) rotate(${fmt(pose.leftBrowTilt)})`,
        );
        leftBrowPathRef.current.setAttribute("d", bPath);
      }
      if (rightBrowGroupRef.current && rightBrowPathRef.current) {
        rightBrowGroupRef.current.setAttribute(
          "transform",
          `translate(21, ${fmt(-13 + pose.rightBrowY)}) rotate(${fmt(pose.rightBrowTilt)})`,
        );
        rightBrowPathRef.current.setAttribute("d", bPath);
      }

      // 8. Morphing Multi-Viseme Mouth
      const showOpen = pose.talkMix > 0.08;
      if (closedMouthRef.current) {
        closedMouthRef.current.setAttribute(
          "d",
          closedMouthPath(pose.mouthSmile, pose.mouthShiftX),
        );
        closedMouthRef.current.setAttribute("opacity", fmt(clamp(1 - pose.talkMix * 1.4, 0, 1)));
      }
      if (
        openMouthGroupRef.current &&
        openMouthClipPathRef.current &&
        openMouthFillRef.current &&
        openMouthTongueRef.current
      ) {
        openMouthGroupRef.current.setAttribute(
          "opacity",
          showOpen ? fmt(clamp(pose.talkMix * 1.25, 0, 1)) : "0",
        );
        if (showOpen) {
          const { outer, tongue } = openMouthPaths(pose);
          openMouthClipPathRef.current.setAttribute("d", outer);
          openMouthFillRef.current.setAttribute("d", outer);
          openMouthTongueRef.current.setAttribute("d", tongue);
        }
      }

      // 9. Articulated Arms & Hands (forearm-aligned tangent + gentle wrist flex)
      const left = armPaths(
        102,
        162,
        pose.leftArm.elbowX,
        pose.leftArm.elbowY,
        pose.leftArm.wristX,
        pose.leftArm.wristY,
        -1,
      );
      if (
        leftArmOutlineRef.current &&
        leftArmTubeRef.current &&
        leftArmCreaseRef.current &&
        leftHandGroupRef.current
      ) {
        const leftTangentDeg =
          (Math.atan2(
            pose.leftArm.wristY - pose.leftArm.elbowY,
            pose.leftArm.wristX - pose.leftArm.elbowX,
          ) *
            180) /
          Math.PI;
        const leftDeg = leftTangentDeg + pose.leftArm.handAngle;
        const leftFlipY = Math.cos((leftDeg * Math.PI) / 180) < 0 ? -1 : 1;
        leftArmOutlineRef.current.setAttribute("d", left.tube);
        leftArmTubeRef.current.setAttribute("d", left.tube);
        leftArmCreaseRef.current.setAttribute("d", left.crease);
        leftHandGroupRef.current.setAttribute(
          "transform",
          `translate(${fmt(pose.leftArm.wristX)}, ${fmt(pose.leftArm.wristY)}) rotate(${fmt(leftDeg)})`,
        );
        if (leftFlipRef.current) {
          leftFlipRef.current.setAttribute("transform", `scale(1, ${leftFlipY})`);
        }
        if (leftFingersRef.current) {
          const s = 0.92 + pose.leftArm.handSpread * 0.14;
          leftFingersRef.current.setAttribute("transform", `scale(${fmt(s)}, ${fmt(s)})`);
        }
      }

      const right = armPaths(
        218,
        162,
        pose.rightArm.elbowX,
        pose.rightArm.elbowY,
        pose.rightArm.wristX,
        pose.rightArm.wristY,
        1,
      );
      if (
        rightArmOutlineRef.current &&
        rightArmTubeRef.current &&
        rightArmCreaseRef.current &&
        rightHandGroupRef.current
      ) {
        const rightTangentDeg =
          (Math.atan2(
            pose.rightArm.wristY - pose.rightArm.elbowY,
            pose.rightArm.wristX - pose.rightArm.elbowX,
          ) *
            180) /
          Math.PI;
        const rightDeg = rightTangentDeg + pose.rightArm.handAngle;
        const rightFlipY = Math.cos((rightDeg * Math.PI) / 180) < 0 ? -1 : 1;
        rightArmOutlineRef.current.setAttribute("d", right.tube);
        rightArmTubeRef.current.setAttribute("d", right.tube);
        rightArmCreaseRef.current.setAttribute("d", right.crease);
        rightHandGroupRef.current.setAttribute(
          "transform",
          `translate(${fmt(pose.rightArm.wristX)}, ${fmt(pose.rightArm.wristY)}) rotate(${fmt(rightDeg)})`,
        );
        if (rightFlipRef.current) {
          rightFlipRef.current.setAttribute("transform", `scale(1, ${rightFlipY})`);
        }
        if (rightFingersRef.current) {
          const s = 0.92 + pose.rightArm.handSpread * 0.14;
          rightFingersRef.current.setAttribute("transform", `scale(${fmt(s)}, ${fmt(s)})`);
        }
      }
    };

    const tick = (now: number) => {
      if (!rigRef.current) {
        rigRef.current = createLioRigEngine(now);
      }

      const props = latestProps.current;
      let resolvedBreathingOrigin = props.breathingStartedAt;
      if (props.activity === "breathing") {
        if (resolvedBreathingOrigin === null || resolvedBreathingOrigin === 0) {
          autoBreathOrigin.current ??= now;
          resolvedBreathingOrigin = autoBreathOrigin.current;
        }
      } else {
        autoBreathOrigin.current = null;
      }

      const pose = stepLioRig(rigRef.current, {
        now,
        mood: props.mood,
        activity: props.activity,
        gesture: props.gesture,
        visemes: visemes.current,
        gaze: gaze.current,
        micLevel: micLevel.current,
        breathingStartedAt: resolvedBreathingOrigin,
        reducedMotion: motionQuery.matches,
      });

      applyPose(pose);

      // Notify UI only when the discrete breathing phase or countdown second changes
      const bKey = pose.breathing ? `${pose.breathing.phase}-${pose.breathing.secondsLeft}` : "";
      if (bKey !== lastBreathingKey.current) {
        lastBreathingKey.current = bKey;
        props.onBreathingTick?.(pose.breathing);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [gaze, micLevel, visemes]);

  // Dock mode frames Lio's warm upper bust & hands closely; stage mode shows the full grounded silhouette + halo
  const viewBox = variant === "dock" ? "48 44 224 224" : "0 0 320 292";

  return (
    <svg viewBox={viewBox} className={className} role="img" aria-label={label} focusable="false">
      <defs>
        <clipPath id={bodyClipId}>
          <path d={BODY_PATH} />
        </clipPath>
        <clipPath id={mouthClipId}>
          <path ref={openMouthClipPathRef} d="M -8,0 Q 0,0 8,0 Z" />
        </clipPath>
        {/* Subtle Headspace risograph / warm paper grain filter */}
        <filter id={grainId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
            result="noise"
          />
          <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
          <feComponentTransfer in="mono" result="softNoise">
            <feFuncA type="linear" slope="0.06" />
          </feComponentTransfer>
          <feComposite in="softNoise" in2="SourceGraphic" operator="in" result="clippedNoise" />
          <feBlend in="SourceGraphic" in2="clippedNoise" mode="multiply" />
        </filter>
      </defs>

      {/* Concentric soft sage Headspace aura rings */}
      <g className="lio-aura">
        <circle
          ref={auraOuterRef}
          cx="160"
          cy="144"
          r="112"
          fill="var(--lio-halo-outer)"
          opacity="0.4"
        />
        <circle
          ref={auraRingRef}
          cx="160"
          cy="144"
          r="92"
          fill="none"
          stroke="var(--lio-halo-stroke)"
          strokeWidth="2.4"
          opacity="0.6"
        />
        <circle
          ref={auraInnerRef}
          cx="160"
          cy="144"
          r="72"
          fill="var(--lio-halo-inner)"
          opacity="0.34"
        />
      </g>

      {/* Ground contact shadow */}
      <ellipse ref={shadowRef} cx="160" cy="266" rx="68" ry="8.5" fill="var(--lio-shadow)" />

      {/* Animated Lio Body + Arms + 2.5D Face */}
      <g ref={bodyGroupRef} filter={`url(#${grainId})`}>
        {/* Main organic pear-pebble body with sage & deep moss wave bands */}
        <g clipPath={`url(#${bodyClipId})`}>
          <rect x="70" y="54" width="180" height="224" fill="var(--lio-body)" />
          {/* Warm terracotta curved under-belly shade */}
          <path
            d="M 80,214 C 110,224 136,210 156,196 C 142,226 116,244 82,240 Z"
            fill="var(--lio-shade)"
            opacity="0.42"
          />
          {/* Sage-moss organic wave band */}
          <path d={SAGE_BAND_PATH} fill="var(--lio-band-sage)" />
          {/* Deep pine-moss grounded base */}
          <path d={DEEP_BASE_PATH} fill="var(--lio-band-deep)" />
        </g>

        {/* Left articulated arm & hand (2-pass warm terracotta contour + ochre fill) */}
        <g className="lio-arm-left">
          <path
            ref={leftArmOutlineRef}
            d="M 102,162 Q 80,204 132,192"
            fill="none"
            stroke="var(--lio-arm-crease)"
            strokeWidth="26.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
          />
          <path
            ref={leftArmTubeRef}
            d="M 102,162 Q 80,204 132,192"
            fill="none"
            stroke="var(--lio-body)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="106" cy="162" r="14" fill="var(--lio-body)" />
          <path
            ref={leftArmCreaseRef}
            d="M 104,176 Q 94,198 106,206"
            fill="none"
            stroke="var(--lio-arm-crease)"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
          <g ref={leftHandGroupRef} transform="translate(132, 192) rotate(-13)">
            <HandGraphic
              flipRef={(el) => {
                leftFlipRef.current = el;
              }}
              spreadRef={(el) => {
                leftFingersRef.current = el;
              }}
            />
          </g>
        </g>

        {/* Right articulated arm & hand (2-pass warm terracotta contour + ochre fill) */}
        <g className="lio-arm-right">
          <path
            ref={rightArmOutlineRef}
            d="M 218,162 Q 240,204 188,192"
            fill="none"
            stroke="var(--lio-arm-crease)"
            strokeWidth="26.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
          />
          <path
            ref={rightArmTubeRef}
            d="M 218,162 Q 240,204 188,192"
            fill="none"
            stroke="var(--lio-body)"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="214" cy="162" r="14" fill="var(--lio-body)" />
          <path
            ref={rightArmCreaseRef}
            d="M 216,176 Q 226,198 214,206"
            fill="none"
            stroke="var(--lio-arm-crease)"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
          <g ref={rightHandGroupRef} transform="translate(188, 192) rotate(-167)">
            <HandGraphic
              flipRef={(el) => {
                rightFlipRef.current = el;
              }}
              spreadRef={(el) => {
                rightFingersRef.current = el;
              }}
            />
          </g>
        </g>

        {/* 2.5D Face Group */}
        <g ref={faceGroupRef} transform="translate(160, 115)">
          {/* Warm terracotta oval cheeks */}
          <ellipse
            ref={leftCheekRef}
            cx="-33"
            cy="13"
            rx="11"
            ry="5.4"
            fill="var(--lio-cheek)"
            opacity="0.62"
          />
          <ellipse
            ref={rightCheekRef}
            cx="33"
            cy="13"
            rx="11"
            ry="5.4"
            fill="var(--lio-cheek)"
            opacity="0.62"
          />

          {/* Left Eye (open dot + serene arc + happy arc) */}
          <g ref={leftEyeGroupRef} transform="translate(-21, 1)">
            <ellipse ref={leftPupilRef} cx="0" cy="0" rx="5.1" ry="5.6" fill="var(--lio-ink)" />
          </g>
          <path
            ref={leftSereneRef}
            d="M -28,-0.5 Q -21,6 -14,-0.5"
            fill="none"
            stroke="var(--lio-ink)"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0"
          />
          <path
            ref={leftHappyRef}
            d="M -28,2.5 Q -21,-4.5 -14,2.5"
            fill="none"
            stroke="var(--lio-ink)"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0"
          />

          {/* Right Eye (open dot + serene arc + happy arc) */}
          <g ref={rightEyeGroupRef} transform="translate(21, 1)">
            <ellipse ref={rightPupilRef} cx="0" cy="0" rx="5.1" ry="5.6" fill="var(--lio-ink)" />
          </g>
          <path
            ref={rightSereneRef}
            d="M 14,-0.5 Q 21,6 28,-0.5"
            fill="none"
            stroke="var(--lio-ink)"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0"
          />
          <path
            ref={rightHappyRef}
            d="M 14,2.5 Q 21,-4.5 28,2.5"
            fill="none"
            stroke="var(--lio-ink)"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0"
          />

          {/* Expressive Eyebrows */}
          <g ref={leftBrowGroupRef} transform="translate(-21, -13) rotate(-3)">
            <path
              ref={leftBrowPathRef}
              d="M -9.5,0.8 Q 0,-5.6 9.5,0.8"
              fill="none"
              stroke="var(--lio-ink)"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
          </g>
          <g ref={rightBrowGroupRef} transform="translate(21, -13) rotate(3)">
            <path
              ref={rightBrowPathRef}
              d="M -9.5,0.8 Q 0,-5.6 9.5,0.8"
              fill="none"
              stroke="var(--lio-ink)"
              strokeWidth="3.4"
              strokeLinecap="round"
            />
          </g>

          {/* Signature Headspace curved nose with subtle extra parallax */}
          <path
            ref={noseRef}
            d="M 0,-4 C 2.2,1.5 3.6,5.5 2.4,8 C 1.3,10 -1.8,10.2 -3.8,9"
            fill="none"
            stroke="var(--lio-ink)"
            strokeWidth="3.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Morphing Mouth (resting ink smile/concern OR multi-viseme open mouth with warm tongue) */}
          <g transform="translate(0, 21)">
            <path
              ref={closedMouthRef}
              d="M -12,-1.5 Q 0,4.5 12,-1.5"
              fill="none"
              stroke="var(--lio-ink)"
              strokeWidth="3.3"
              strokeLinecap="round"
            />
            <g ref={openMouthGroupRef} opacity="0">
              <path ref={openMouthFillRef} d="M -10,-1 Q 0,0 10,-1 Z" fill="var(--lio-ink)" />
              <g clipPath={`url(#${mouthClipId})`}>
                <path ref={openMouthTongueRef} d="M -7,12 Q 0,5 7,12 Z" fill="var(--lio-tongue)" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

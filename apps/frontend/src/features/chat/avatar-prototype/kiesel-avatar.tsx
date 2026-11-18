import { Fit, Layout, RuntimeLoader, useRive } from "@rive-app/react-webgl2";
import wasmUrl from "@rive-app/webgl2/rive.wasm?url";
import wasmFallbackUrl from "@rive-app/webgl2/rive_fallback.wasm?url";
import { useEffect, useState } from "react";
import type { RefObject } from "react";
import kieselUrl from "./art/kiesel.riv?url";
import posterUrl from "./art/kiesel-poster.webp";

RuntimeLoader.setWasmUrl(wasmUrl);
RuntimeLoader.setWasmFallbackUrl(wasmFallbackUrl);

// The numbers match the ordered timelines in art/kiesel.mjs.
const KIESEL_POSES = { calm: 0, happy: 1, caring: 2, listening: 3, thinking: 4, greeting: 5 };

export type KieselPose = keyof typeof KIESEL_POSES;

export type KieselAvatarProps = {
  pose: KieselPose;
  gaze: RefObject<{ x: number; y: number }>;
  voiceLevel: RefObject<number>;
  speaking: boolean;
  greetingAt: number | null;
};

export function KieselAvatar({ pose, gaze, voiceLevel, speaking, greetingAt }: KieselAvatarProps) {
  const [loadError, setLoadError] = useState(false);
  const { rive, RiveComponent } = useRive({
    src: kieselUrl,
    artboard: "Kiesel",
    stateMachine: "Kiesel",
    autoBind: true,
    autoplay: true,
    layout: new Layout({ fit: Fit.Contain }),
    shouldDisableRiveListeners: true,
    onLoadError: () => setLoadError(true),
  });
  const model = rive?.viewModelInstance;

  useEffect(() => {
    const expression = model?.number("pose");
    if (!expression) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      expression.value = KIESEL_POSES[motion.matches && pose === "greeting" ? "happy" : pose];
    };
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, [model, pose]);

  useEffect(() => {
    if (!model) return;
    const eyeX = model.number("eyeX");
    const eyeY = model.number("eyeY");
    const blink = model.number("blink");
    const lift = model.number("lift");
    const mouthOpen = model.number("mouthOpen");
    const talkOpacity = model.number("talkOpacity");
    const restOpacity = model.number("restOpacity");
    if (!eyeX || !eyeY || !blink || !lift || !mouthOpen || !talkOpacity || !restOpacity) return;

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const gazePosition = { x: eyeX.value, y: eyeY.value - 1 };
    let expressionBlend = talkOpacity.value;
    let frame = 0;

    const tick = (now: number) => {
      const reduced = reducedMotion.matches;
      const targetX = reduced ? 0 : gaze.current.x;
      const targetY = reduced ? 0 : gaze.current.y;
      gazePosition.x += (targetX - gazePosition.x) * 0.2;
      gazePosition.y += (targetY - gazePosition.y) * 0.2;
      eyeX.value = gazePosition.x;
      eyeY.value = gazePosition.y + 1;

      const blinkTime = (now + 750) % 4_600;
      blink.value =
        reduced || blinkTime > 160 ? 1 : 1 - Math.sin((blinkTime / 160) * Math.PI) * 0.92;
      const greetingProgress = greetingAt === null ? 1 : Math.min(1, (now - greetingAt) / 850);
      const bounce = Math.sin(greetingProgress * Math.PI) * 14;
      lift.value = reduced ? 0 : Math.sin(now / 760) * 2.1 - bounce;

      const level = speaking ? (reduced ? 0.25 : voiceLevel.current) : 0;
      const targetBlend = speaking ? Math.min(1, level * 7) : 0;
      expressionBlend += (targetBlend - expressionBlend) * 0.5;
      mouthOpen.value = 0.18 + level * 1.04;
      talkOpacity.value = expressionBlend;
      restOpacity.value = 1 - expressionBlend;
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [model, gaze, voiceLevel, speaking, greetingAt]);

  return (
    <div className="kiesel-canvas" data-ready={Boolean(model)}>
      <RiveComponent className="size-full" aria-hidden="true" />
      {!model && (
        <img className="absolute inset-0 size-full object-contain" src={posterUrl} alt="" />
      )}
      {loadError && (
        <p className="kiesel-canvas-error" role="status">
          Statische Vorschau
        </p>
      )}
    </div>
  );
}

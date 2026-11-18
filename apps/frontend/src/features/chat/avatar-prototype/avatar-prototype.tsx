import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  AudioLines,
  Brain,
  Hand,
  Headphones,
  HeartHandshake,
  MoveHorizontal,
  Smile,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { KieselAvatar } from "./kiesel-avatar";
import type { KieselPose } from "./kiesel-avatar";
import threePoster from "./art/3d/kiesel-poster.webp";
// Generated with Piper and the CC0 Thorsten-Voice/Piper-Scratch German model.
import sampleUrl from "./sample-de.mp3?url";
import { useAvatarSample } from "./use-avatar-sample";
import "./avatar-prototype.css";

const KieselThree = lazy(() => import("./kiesel-three"));

const EXPRESSIONS = [
  { pose: "calm", label: "Ruhig", icon: Smile },
  { pose: "happy", label: "Freude", icon: Sparkles },
  { pose: "caring", label: "Mitgefühl", icon: HeartHandshake },
] as const;

const REACTIONS = [
  { pose: "listening", label: "Zuhören", icon: Headphones },
  { pose: "thinking", label: "Nachdenken", icon: Brain },
] as const;

const POSE_LABEL: Record<KieselPose, string> = {
  calm: "Ruhig",
  happy: "Freut sich",
  caring: "Zeigt Mitgefühl",
  listening: "Hört zu · Demo",
  thinking: "Denkt nach · Demo",
  greeting: "Begrüßt dich",
};

export default function AvatarPrototype({ threeDimensional }: { threeDimensional: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const gaze = useRef({ x: 0, y: 0 });
  const viewAngle = useRef(-0.22);
  const drag = useRef<{ id: number; x: number; y: number; angle: number; moved: boolean } | null>(
    null,
  );
  const skipClick = useRef(false);
  const { audio, playing, error, play, stop, syncPlayback, voiceLevel } = useAvatarSample(stage);
  const [pose, setPose] = useState<KieselPose>("calm");
  const [greetingAt, setGreetingAt] = useState<number | null>(null);
  const expression = greetingAt === null ? pose : "greeting";

  useEffect(() => {
    if (greetingAt === null) return;
    const timeout = window.setTimeout(() => setGreetingAt(null), 1080);
    return () => window.clearTimeout(timeout);
  }, [greetingAt]);

  function selectPose(next: KieselPose) {
    setGreetingAt(null);
    setPose(next);
  }

  function toggleSpeech() {
    if (audio.current?.paused === false) {
      stop();
      return;
    }
    void play();
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!threeDimensional || !event.isPrimary || event.button !== 0) return;
    skipClick.current = false;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      angle: viewAngle.current,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePointer(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id === event.pointerId) {
      const offset = event.clientX - drag.current.x;
      if (
        drag.current.moved ||
        Math.abs(offset) > Math.max(5, Math.abs(event.clientY - drag.current.y))
      ) {
        drag.current.moved = true;
        viewAngle.current = drag.current.angle + offset * 0.015;
      }
    }
    if (event.pointerType !== "mouse") return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    gaze.current = {
      x: ((event.clientX - left) / width - 0.5) * 13,
      y: ((event.clientY - top) / height - 0.5) * 11,
    };
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    skipClick.current = drag.current.moved;
    drag.current = null;
  }

  const avatarProps = { pose: expression, gaze, voiceLevel, speaking: playing, greetingAt };

  return (
    <section className="kiesel-lab flex flex-col gap-4 pb-2" aria-labelledby="kiesel-title">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
            Avatar-Prototyp
          </p>
          <h1 id="kiesel-title" className="text-display">
            Kiesel
          </h1>
        </div>
        <Button asChild variant="ghost" className="h-tap-min gap-2">
          <Link to="/chat" search={{}}>
            <ArrowLeft aria-hidden /> Zum Chat
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Avatar-Ansicht">
        <Button asChild variant={threeDimensional ? "secondary" : "outline"} className="h-11">
          <Link
            to="/chat"
            search={{ variant: "kiesel-3d" }}
            aria-current={threeDimensional ? "page" : undefined}
          >
            3D
          </Link>
        </Button>
        <Button asChild variant={threeDimensional ? "outline" : "secondary"} className="h-11">
          <Link
            to="/chat"
            search={{ variant: "kiesel" }}
            aria-current={threeDimensional ? undefined : "page"}
          >
            2D · Rive
          </Link>
        </Button>
      </div>

      <div
        ref={stage}
        className="kiesel-stage"
        data-speaking={playing}
        data-view={threeDimensional ? "3d" : "rive"}
      >
        {threeDimensional ? (
          <Suspense
            fallback={
              <div className="kiesel-three-poster">
                <img src={threePoster} alt="" />
              </div>
            }
          >
            <KieselThree {...avatarProps} viewAngle={viewAngle} />
          </Suspense>
        ) : (
          <KieselAvatar {...avatarProps} />
        )}
        <button
          type="button"
          className="kiesel-stage-action"
          aria-describedby={threeDimensional ? "kiesel-drag-help kiesel-keyboard-help" : undefined}
          onClick={(event) => {
            if (!skipClick.current || event.detail === 0) {
              const now = performance.now();
              setGreetingAt((previous) => previous ?? now);
            }
            skipClick.current = false;
          }}
          onKeyDown={(event) => {
            if (!threeDimensional || (event.key !== "ArrowLeft" && event.key !== "ArrowRight"))
              return;
            event.preventDefault();
            viewAngle.current += event.key === "ArrowLeft" ? -0.27 : 0.27;
          }}
          onPointerDown={startDrag}
          onPointerMove={movePointer}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onPointerLeave={() => {
            gaze.current = { x: 0, y: 0 };
          }}
        >
          <span className="kiesel-tap">
            <Hand size={15} aria-hidden /> Kiesel antippen
          </span>
        </button>
        {threeDimensional && (
          <>
            <span className="kiesel-drag-hint" id="kiesel-drag-help">
              <MoveHorizontal size={15} aria-hidden /> Ziehen zum Drehen
            </span>
            <span className="sr-only" id="kiesel-keyboard-help">
              Mit der linken oder rechten Pfeiltaste drehen.
            </span>
          </>
        )}
        <div className="kiesel-status" role="status">
          {playing ? <AudioLines size={15} aria-hidden /> : <span aria-hidden="true" />}
          {playing ? "Spricht" : POSE_LABEL[expression]}
        </div>
        <div className="kiesel-meter" aria-hidden="true">
          <i /> <i /> <i /> <i /> <i />
        </div>
      </div>

      <div className="grid gap-2" role="group" aria-labelledby="kiesel-emotions">
        <h2 id="kiesel-emotions" className="text-sm font-semibold">
          Ausdruck wählen
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {EXPRESSIONS.map(({ pose: next, label, icon: Icon }) => (
            <Button
              key={next}
              variant={pose === next ? "secondary" : "outline"}
              className="h-tap-min gap-1.5 px-1.5"
              aria-pressed={pose === next}
              onClick={() => selectPose(next)}
            >
              <Icon aria-hidden />
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border bg-card p-3">
        <div
          className="grid grid-cols-2 gap-2"
          role="group"
          aria-label="Gesprächsreaktionen simulieren"
        >
          {REACTIONS.map(({ pose: next, label, icon: Icon }) => (
            <Button
              key={next}
              variant={pose === next ? "secondary" : "ghost"}
              className="h-tap-min gap-2"
              aria-pressed={pose === next}
              onClick={() => selectPose(next)}
            >
              <Icon aria-hidden /> {label}
            </Button>
          ))}
        </div>
        <Button className="h-tap-min gap-2" onClick={toggleSpeech} aria-describedby="kiesel-sample">
          {playing ? <Square aria-hidden /> : <Volume2 aria-hidden />}
          {playing ? "Hörprobe stoppen" : "Hörprobe abspielen"}
        </Button>
        <p id="kiesel-sample" className="px-1 text-sm leading-5 text-muted-foreground">
          „Hallo. Schön, dass du da bist. Wir können uns Zeit nehmen. Was möchtest du heute
          erzählen?“
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            Die Hörprobe konnte nicht abgespielt werden.
          </p>
        )}
        <audio
          ref={audio}
          src={sampleUrl}
          preload="none"
          onPlaying={syncPlayback}
          onPause={syncPlayback}
          onEnded={syncPlayback}
        />
      </div>
    </section>
  );
}

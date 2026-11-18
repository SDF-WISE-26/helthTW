import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Circle,
  Ellipsis,
  Headphones,
  Square,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { AVATAR_VARIANTS } from "./avatar-variants";
import type { AvatarVariant } from "./avatar-variants";
// Generated with Piper and the CC0 Thorsten-Voice/Piper-Scratch German model.
import sampleUrl from "./sample-de.mp3?url";
import { useAvatarSample } from "./use-avatar-sample";
import "./avatar-prototype.css";

const DEMO_STATES = [
  { id: "idle", label: "Ruhe", icon: Circle },
  { id: "listening", label: "Zuhören", icon: Headphones },
  { id: "thinking", label: "Denken", icon: Ellipsis },
] as const;

type DemoState = (typeof DEMO_STATES)[number]["id"];

const STATE_LABEL = {
  idle: "In Ruhe",
  listening: "Hört zu · Simulation",
  thinking: "Denkt nach · Simulation",
  speaking: "Spricht",
};

// Throwaway visual study. Compare three characters against the same chat states and audio.
export default function AvatarPrototype({
  variant,
  onVariantChange,
}: {
  variant: AvatarVariant;
  onVariantChange: (variant: AvatarVariant) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const { audio, playing, error, play, stop, syncPlayback } = useAvatarSample(stage);
  const [demoState, setDemoState] = useState<DemoState>("idle");
  const state = playing ? "speaking" : demoState;
  const avatar = AVATAR_VARIANTS.find(({ id }) => id === variant) ?? AVATAR_VARIANTS[0];

  function selectState(next: DemoState) {
    stop();
    setDemoState(next);
  }

  function toggleSpeech() {
    if (audio.current?.paused === false) {
      stop();
      return;
    }

    setDemoState("idle");
    void play();
  }

  return (
    <section className="avatar-lab flex flex-col gap-4" aria-labelledby="avatar-lab-title">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div>
          <p className="mb-0.5 text-xs font-semibold tracking-widest text-muted-foreground uppercase">
            Prototyp
          </p>
          <h1 id="avatar-lab-title" className="text-title">
            Avatar-Labor
          </h1>
        </div>
        <Button asChild variant="ghost" className="h-tap-min gap-2">
          <Link to="/chat" search={{}}>
            <ArrowLeft aria-hidden /> Zum Chat
          </Link>
        </Button>
      </div>

      <div
        ref={stage}
        className="avatar-lab-stage"
        data-state={state}
        data-variant={variant}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse") return;
          const surface = event.currentTarget;
          const { left, top, width, height } = surface.getBoundingClientRect();
          surface.style.setProperty("--look-x", `${((event.clientX - left) / width - 0.5) * 20}px`);
          surface.style.setProperty("--look-y", `${((event.clientY - top) / height - 0.5) * 14}px`);
        }}
        onPointerLeave={(event) => {
          event.currentTarget.style.removeProperty("--look-x");
          event.currentTarget.style.removeProperty("--look-y");
        }}
      >
        <div className="avatar-lab-status" role="status">
          <span aria-hidden="true" />
          {STATE_LABEL[state]}
        </div>
        <AvatarFigure variant={variant} />
        <div className="avatar-lab-meter" aria-hidden="true">
          <i /> <i /> <i /> <i /> <i />
        </div>
      </div>

      <div>
        <h2 className="text-card-title">{avatar.name}</h2>
        <p className="text-sm text-muted-foreground">{avatar.description}</p>
      </div>

      <div className="grid gap-2">
        <Button className="h-tap-min gap-2" onClick={toggleSpeech}>
          {playing ? <Square aria-hidden /> : <Volume2 aria-hidden />}
          {playing ? "Hörprobe stoppen" : "Hörprobe abspielen"}
        </Button>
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

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Avatar-Zustand ausprobieren">
        {DEMO_STATES.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant={state === id ? "secondary" : "outline"}
            className="h-tap-min gap-2 px-2"
            aria-pressed={state === id}
            onClick={() => selectState(id)}
          >
            <Icon aria-hidden />
            {label}
          </Button>
        ))}
      </div>

      <p className="rounded-xl border bg-card px-3.5 py-3 text-sm leading-5 text-muted-foreground">
        „Hallo. Schön, dass du da bist. Wir können uns Zeit nehmen. Was möchtest du heute erzählen?“
      </p>

      <AvatarSwitcher variant={variant} onVariantChange={onVariantChange} />
    </section>
  );
}

function AvatarFigure({ variant }: { variant: AvatarVariant }) {
  return (
    <div className="avatar-lab-figure" aria-hidden="true">
      <div className="avatar-lab-shadow" />
      <div className="avatar-lab-pose">
        <div className="avatar-lab-float">
          {variant === "kiesel" && (
            <div className="avatar-lab-kiesel">
              <div className="avatar-lab-face">
                <div className="avatar-lab-eyes">
                  <i /> <i />
                </div>
                <i className="avatar-lab-mouth" />
              </div>
            </div>
          )}
          {variant === "luma" && (
            <div className="avatar-lab-luma">
              <i className="avatar-lab-core" />
              <i /> <i /> <i /> <i />
            </div>
          )}
          {variant === "orbit" && (
            <div className="avatar-lab-orbit">
              <i className="avatar-lab-ring-back" />
              <i className="avatar-lab-planet" />
              <i className="avatar-lab-ring-front" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AvatarSwitcher({
  variant,
  onVariantChange,
}: {
  variant: AvatarVariant;
  onVariantChange: (variant: AvatarVariant) => void;
}) {
  const index = AVATAR_VARIANTS.findIndex(({ id }) => id === variant);
  const previous = AVATAR_VARIANTS.at(index - 1) ?? AVATAR_VARIANTS[0];
  const next = AVATAR_VARIANTS[(index + 1) % AVATAR_VARIANTS.length]!;

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, [contenteditable]")
      )
        return;

      event.preventDefault();
      onVariantChange(event.key === "ArrowLeft" ? previous.id : next.id);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next.id, previous.id, onVariantChange]);

  return (
    <div
      className="avatar-lab-switcher fixed bottom-[4.5rem] left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full p-1 shadow-lg"
      role="group"
      aria-label="Avatar wechseln"
    >
      <Button
        variant="ghost"
        size="icon"
        className="size-12 rounded-full hover:bg-white/15 hover:text-white"
        aria-label={`Vorheriger Avatar: ${previous.name}`}
        onClick={() => onVariantChange(previous.id)}
      >
        <ChevronLeft aria-hidden />
      </Button>
      <span className="min-w-22 text-center text-xs font-medium" aria-live="polite">
        {index + 1} / {AVATAR_VARIANTS.length} · {AVATAR_VARIANTS[index]?.name}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="size-12 rounded-full hover:bg-white/15 hover:text-white"
        aria-label={`Nächster Avatar: ${next.name}`}
        onClick={() => onVariantChange(next.id)}
      >
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

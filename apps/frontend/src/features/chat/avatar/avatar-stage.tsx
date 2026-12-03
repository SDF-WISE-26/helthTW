import {
  ArrowLeft,
  Brain,
  Check,
  Hand,
  Headphones,
  HeartHandshake,
  MessageSquare,
  Mic,
  MicOff,
  Smile,
  Square,
  Sun,
  Volume2,
  Wind,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  ACTIVITY_STATUS_LABELS,
  MOOD_LABELS,
  type AvatarActivity,
  type AvatarGaze,
  type AvatarGesture,
  type AvatarGestureEvent,
  type AvatarMood,
  type BreathingSnapshot,
} from "./avatar-contract";
import { AvatarCompanion } from "./avatar-companion";
import { useAvatarAudio } from "./use-avatar-audio";
// CC0 Thorsten-Voice / Piper German sample reused for offline-capable formant lip-sync preview
import sampleUrl from "./assets/sample-de.mp3?url";

const SAMPLE_CAPTION =
  "Hallo. Schön, dass du da bist. Wir können uns Zeit nehmen. Was möchtest du heute erzählen?";

const MOOD_ITEMS: ReadonlyArray<{
  mood: AvatarMood;
  label: string;
  icon: typeof Smile;
}> = [
  { mood: "listening", label: "Zuhören", icon: Headphones },
  { mood: "calm", label: "Ruhig", icon: Smile },
  { mood: "warm", label: "Warm", icon: Sun },
  { mood: "empathetic", label: "Mitgefühl", icon: HeartHandshake },
  { mood: "thinking", label: "Überlegen", icon: Brain },
  { mood: "grounding", label: "Atmen", icon: Wind },
];

const GESTURE_ITEMS: ReadonlyArray<{
  kind: AvatarGesture;
  label: string;
}> = [
  { kind: "wave", label: "Winken" },
  { kind: "nod", label: "Nicken" },
  { kind: "heart", label: "Mitfühlen" },
  { kind: "offer", label: "Anbieten" },
  { kind: "chin_think", label: "Überlegen" },
];

const DEMO_MOMENTS: ReadonlyArray<{
  id: string;
  title: string;
  mood: AvatarMood;
  gesture: AvatarGesture;
  text: string;
}> = [
  {
    id: "shift",
    title: "Nach dem Einsatz",
    mood: "empathetic",
    gesture: "heart",
    text: "Das klingt, als würde dich der Einsatz noch stark begleiten. Du musst hier nichts erklären, wir nehmen uns einfach ruhig Zeit.",
  },
  {
    id: "sleep",
    title: "Wenig Schlaf",
    mood: "warm",
    gesture: "offer",
    text: "Zwei Nächte kaum Schlaf, das zehrt wirklich. Wenn du magst, zeige ich dir ein paar kurze Tipps zum Runterkommen.",
  },
  {
    id: "ground",
    title: "Kurz durchatmen",
    mood: "calm",
    gesture: "open_hands",
    text: "Lass uns kurz gemeinsam einen ruhigen Atemzug nehmen. Eins, zwei, drei, vier — und ganz langsam wieder aus.",
  },
];

export type AvatarStageProps = {
  /** Switch back to the live chat thread */
  onBackToChat?: () => void;
  /** Latest assistant reply from live chat (shown as optional quick context) */
  latestReply?: string;
  /** Optional quick mood override when opened directly from a state (e.g. breathing) */
  initialBreathing?: boolean;
};

export function AvatarStage({
  onBackToChat,
  latestReply,
  initialBreathing = false,
}: AvatarStageProps) {
  const meterRef = useRef<HTMLDivElement>(null);
  const gaze = useRef<AvatarGaze>({ x: 0, y: 0 });
  const gestureSeq = useRef(1);

  const [mood, setMood] = useState<AvatarMood>(initialBreathing ? "grounding" : "listening");
  const [gesture, setGesture] = useState<AvatarGestureEvent | null>(null);
  const [breathingActive, setBreathingActive] = useState(initialBreathing);
  const [breathingCue, setBreathingCue] = useState<BreathingSnapshot | null>(null);
  const [activeMomentId, setActiveMomentId] = useState<string | null>(null);

  const triggerGesture = useCallback((kind: AvatarGesture) => {
    gestureSeq.current += 1;
    setGesture({ id: gestureSeq.current, kind, startedAt: performance.now() });
  }, []);

  const {
    audioRef,
    visemes,
    micLevel,
    speaking,
    speechSource,
    caption,
    micActive,
    audioError,
    playSample,
    speakPhrase,
    stopSpeaking,
    toggleMic,
    syncSamplePlayback,
  } = useAvatarAudio(meterRef, {
    onMicPauseNod: () => triggerGesture("nod"),
  });

  const activity: AvatarActivity = breathingActive
    ? "breathing"
    : speaking
      ? "speaking"
      : micActive || mood === "listening"
        ? "listening"
        : mood === "thinking"
          ? "thinking"
          : "idle";

  const selectMood = (next: AvatarMood) => {
    setActiveMomentId(null);
    stopSpeaking();
    if (next === "grounding") {
      setMood("grounding");
      setBreathingActive(true);
      return;
    }
    setBreathingActive(false);
    setBreathingCue(null);
    setMood(next);
    if (next === "empathetic") triggerGesture("heart");
    if (next === "thinking") triggerGesture("chin_think");
  };

  const toggleBreathing = () => {
    if (breathingActive) {
      setBreathingActive(false);
      setBreathingCue(null);
      setMood("calm");
    } else {
      stopSpeaking();
      setMood("grounding");
      setBreathingActive(true);
    }
  };

  const handleStageMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "touch") return;
    const rect = event.currentTarget.getBoundingClientRect();
    gaze.current = {
      x: ((event.clientX - rect.left) / rect.width - 0.5) * 1.8,
      y: ((event.clientY - rect.top) / rect.height - 0.5) * 1.6,
    };
  };

  const handleStageTap = () => {
    if (breathingActive) return;
    if (mood === "listening" || micActive) {
      triggerGesture("nod");
    } else {
      triggerGesture("wave");
    }
  };

  const handleToggleSample = () => {
    setActiveMomentId(null);
    if (speechSource === "sample") {
      stopSpeaking();
      return;
    }
    setBreathingActive(false);
    setBreathingCue(null);
    setMood("warm");
    void playSample(SAMPLE_CAPTION);
  };

  const handleDemoMoment = (moment: (typeof DEMO_MOMENTS)[number]) => {
    if (speaking && activeMomentId === moment.id) {
      stopSpeaking();
      setActiveMomentId(null);
      return;
    }
    setBreathingActive(false);
    setBreathingCue(null);
    setActiveMomentId(moment.id);
    setMood(moment.mood);
    triggerGesture(moment.gesture);
    speakPhrase(moment.text, { audible: true });
  };

  const statusText =
    breathingActive && breathingCue
      ? `${breathingCue.label} · ${breathingCue.secondsLeft}s`
      : micActive
        ? "Hört dir live zu"
        : speaking
          ? "Spricht"
          : mood === "calm"
            ? ACTIVITY_STATUS_LABELS.idle
            : MOOD_LABELS[mood];

  const spokenCaption = breathingActive ? null : (caption ?? latestReply ?? null);
  const breathingHint = breathingActive
    ? "Folge ruhig dem Kreis und Lios Händen: 4 Sekunden ein, 4 halten, 6 aus."
    : null;

  return (
    <section
      className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-2 pb-6"
      aria-labelledby="lio-stage-heading"
    >
      {/* Clean top bar */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Begleiter · Prototyp
          </p>
          <h1 id="lio-stage-heading" className="text-2xl font-semibold text-foreground">
            Lio
          </h1>
        </div>
        {onBackToChat && (
          <Button variant="secondary" size="lg" className="gap-2" onClick={onBackToChat}>
            <ArrowLeft className="size-4" aria-hidden />
            Zum Chat
          </Button>
        )}
      </div>

      {/* Headspace-inspired calm hero stage */}
      <div className="lio-stage-card flex shrink-0 flex-col items-center px-4 pt-3 pb-4">
        <button
          type="button"
          className="relative flex aspect-[10/9] w-64 cursor-pointer items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Lio antippen für eine Reaktion"
          onClick={handleStageTap}
          onPointerMove={handleStageMove}
          onPointerLeave={() => {
            gaze.current = { x: 0, y: 0 };
          }}
        >
          <AvatarCompanion
            mood={mood}
            activity={activity}
            gesture={gesture}
            visemes={visemes}
            gaze={gaze}
            micLevel={micLevel}
            breathingStartedAt={breathingActive ? 0 : null}
            variant="stage"
            className="size-full"
            onBreathingTick={setBreathingCue}
          />
        </button>

        {/* Centered calm status pill (matches Headspace target design) */}
        <div
          ref={meterRef}
          role="status"
          aria-live="polite"
          className="mt-1 inline-flex min-h-10 items-center gap-2.5 rounded-full bg-secondary px-5 py-2 text-sm font-semibold text-secondary-foreground"
        >
          {(speaking || micActive) && (
            <span className="lio-meter" data-active={speaking || micActive} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
          )}
          {breathingActive && <Wind className="size-4" aria-hidden />}
          <span>{statusText}</span>
        </div>

        {/* Live caption, breathing guidance, or subtle tap hint */}
        {breathingHint ? (
          <p className="mt-3 max-w-xs text-center text-sm leading-relaxed text-muted-foreground">
            {breathingHint}
          </p>
        ) : spokenCaption ? (
          <p className="mt-3 max-w-sm text-center text-sm leading-relaxed text-muted-foreground">
            „{spokenCaption}“
          </p>
        ) : (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <Hand className="size-3.5" aria-hidden />
            Tippe Lio an oder bewege den Blick
          </p>
        )}
      </div>

      {/* Primary Voice & Co-Breathing actions */}
      <div className="flex shrink-0 flex-col gap-2.5 rounded-2xl border bg-card p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="lg"
            variant={speechSource === "sample" ? "secondary" : "default"}
            className="h-12 gap-2"
            onClick={handleToggleSample}
          >
            {speechSource === "sample" ? (
              <Square className="size-4" aria-hidden />
            ) : (
              <Volume2 className="size-4" aria-hidden />
            )}
            {speechSource === "sample" ? "Stopp" : "Hörprobe"}
          </Button>
          <Button
            size="lg"
            variant={breathingActive ? "default" : "secondary"}
            className="h-12 gap-2"
            onClick={toggleBreathing}
            aria-pressed={breathingActive}
          >
            <Wind className="size-4" aria-hidden />
            {breathingActive ? "Atmen beenden" : "4-4-6 Atmen"}
          </Button>
        </div>

        <Button
          size="lg"
          variant={micActive ? "secondary" : "outline"}
          className="h-12 w-full gap-2"
          onClick={() => void toggleMic()}
          aria-pressed={micActive}
        >
          {micActive ? (
            <MicOff className="size-4" aria-hidden />
          ) : (
            <Mic className="size-4" aria-hidden />
          )}
          {micActive ? "Mikrofon beenden" : "Live zuhören (Mikrofon)"}
        </Button>

        {audioError && (
          <p role="alert" className="text-sm text-destructive">
            {audioError}
          </p>
        )}
      </div>

      {/* Moods selector */}
      <div className="flex shrink-0 flex-col gap-2" role="group" aria-labelledby="lio-moods-label">
        <h2 id="lio-moods-label" className="text-sm font-semibold text-foreground">
          Haltung & Ausdruck
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {MOOD_ITEMS.map(({ mood: itemMood, label, icon: Icon }) => {
            const active = breathingActive ? itemMood === "grounding" : mood === itemMood;
            return (
              <Button
                key={itemMood}
                variant={active ? "secondary" : "outline"}
                className="h-12 gap-1.5 px-2 text-xs font-semibold"
                aria-pressed={active}
                onClick={() => selectMood(itemMood)}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span>{label}</span>
              </Button>
            );
          })}
        </div>
      </div>

      {/* Dynamic one-shot moves */}
      <div
        className="flex shrink-0 flex-col gap-2"
        role="group"
        aria-labelledby="lio-gestures-label"
      >
        <h2 id="lio-gestures-label" className="text-sm font-semibold text-foreground">
          Gesten & Bewegungen
        </h2>
        <div className="flex flex-wrap gap-2">
          {GESTURE_ITEMS.map(({ kind, label }) => (
            <Button
              key={kind}
              variant="outline"
              className="h-12 flex-1 min-w-24 px-3 text-sm"
              onClick={() => {
                setBreathingActive(false);
                setBreathingCue(null);
                triggerGesture(kind);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {/* Realistic first-responder conversation moments (mood + gesture + voice/visemes) */}
      <div
        className="flex shrink-0 flex-col gap-2"
        role="group"
        aria-labelledby="lio-moments-label"
      >
        <h2 id="lio-moments-label" className="text-sm font-semibold text-foreground">
          Gesprächsmomente testen
        </h2>
        <div className="flex flex-col gap-2">
          {DEMO_MOMENTS.map((moment) => {
            const isPlayingThis = speaking && activeMomentId === moment.id;
            return (
              <button
                key={moment.id}
                type="button"
                onClick={() => handleDemoMoment(moment)}
                className="flex min-h-12 items-start justify-between gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold text-foreground">{moment.title}</span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {moment.text}
                  </span>
                </div>
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  {isPlayingThis ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    <MessageSquare className="size-4" aria-hidden />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <audio
        ref={audioRef}
        src={sampleUrl}
        preload="none"
        onPlaying={syncSamplePlayback}
        onPause={syncSamplePlayback}
        onEnded={syncSamplePlayback}
      />
    </section>
  );
}

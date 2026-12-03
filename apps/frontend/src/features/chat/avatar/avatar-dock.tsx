import { Maximize2, Volume2, VolumeX, Wind } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  ACTIVITY_STATUS_LABELS,
  MOOD_LABELS,
  type AvatarActivity,
  type AvatarGaze,
  type AvatarGestureEvent,
  type AvatarMood,
  type AvatarVisemeWeights,
} from "./avatar-contract";
import { AvatarCompanion } from "./avatar-companion";

export type AvatarDockProps = {
  mood: AvatarMood;
  activity: AvatarActivity;
  gesture: AvatarGestureEvent | null;
  visemes: RefObject<AvatarVisemeWeights>;
  gaze: RefObject<AvatarGaze>;
  micLevel: RefObject<number>;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onOpenStage: () => void;
  onOpenBreathing: () => void;
  isCrisis: boolean;
};

/**
 * Compact Meta-Muse companion bar docked above the live chat thread.
 * Stays quietly present while you chat, reacts to typing/streaming/material offers,
 * and respectfully steps back during an acute crisis.
 */
export function AvatarDock({
  mood,
  activity,
  gesture,
  visemes,
  gaze,
  micLevel,
  voiceEnabled,
  onToggleVoice,
  onOpenStage,
  onOpenBreathing,
  isCrisis,
}: AvatarDockProps) {
  if (isCrisis) {
    return null;
  }

  const statusText =
    activity === "idle" && mood !== "calm" ? MOOD_LABELS[mood] : ACTIVITY_STATUS_LABELS[activity];

  return (
    <div className="shrink-0 px-4 pb-2">
      <div className="lio-dock-surface flex items-center justify-between gap-2.5 px-2.5 py-2">
        <button
          type="button"
          onClick={onOpenStage}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Lio in der Fokus-Ansicht öffnen"
        >
          <div className="size-14 shrink-0 overflow-hidden rounded-full bg-secondary/45">
            <AvatarCompanion
              mood={mood}
              activity={activity}
              gesture={gesture}
              visemes={visemes}
              gaze={gaze}
              micLevel={micLevel}
              breathingStartedAt={null}
              variant="dock"
              className="size-full"
            />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-sm font-semibold text-foreground">Lio</span>
            <span className="truncate text-xs text-muted-foreground" role="status">
              {statusText}
            </span>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant={voiceEnabled ? "secondary" : "ghost"}
            size="icon"
            className="size-11 rounded-full"
            onClick={onToggleVoice}
            aria-pressed={voiceEnabled}
            aria-label={voiceEnabled ? "Vorlesen ausschalten" : "Antworten vorlesen"}
            title={voiceEnabled ? "Vorlesen aus" : "Antworten vorlesen"}
          >
            {voiceEnabled ? (
              <Volume2 className="size-4" aria-hidden />
            ) : (
              <VolumeX className="size-4" aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            onClick={onOpenBreathing}
            aria-label="Kurze Atemübung mit Lio starten"
            title="4-4-6 Atemübung"
          >
            <Wind className="size-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-11 gap-1.5 rounded-full px-3"
            onClick={onOpenStage}
          >
            <Maximize2 className="size-3.5" aria-hidden />
            <span>Fokus</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

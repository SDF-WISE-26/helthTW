import { Maximize2, Wind } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  AvatarCompanion,
  type AvatarActivity,
  type AvatarGaze,
  type AvatarGestureEvent,
  type AvatarMood,
  type AvatarVisemeWeights,
} from "./avatar";

type ChatEmptyProps = {
  mood: AvatarMood;
  activity: AvatarActivity;
  gesture: AvatarGestureEvent | null;
  visemes: RefObject<AvatarVisemeWeights>;
  gaze: RefObject<AvatarGaze>;
  micLevel: RefObject<number>;
  onTapAvatar: () => void;
  onOpenStage: () => void;
  onOpenBreathing: () => void;
};

export function ChatEmpty({
  mood,
  activity,
  gesture,
  visemes,
  gaze,
  micLevel,
  onTapAvatar,
  onOpenStage,
  onOpenBreathing,
}: ChatEmptyProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto px-4 py-3 text-center">
      <button
        type="button"
        onClick={onTapAvatar}
        className="lio-stage-card flex aspect-[10/9] w-52 cursor-pointer items-center justify-center p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Lio begrüßen"
      >
        <AvatarCompanion
          mood={mood}
          activity={activity}
          gesture={gesture}
          visemes={visemes}
          gaze={gaze}
          micLevel={micLevel}
          breathingStartedAt={null}
          variant="stage"
          className="size-full"
        />
      </button>

      <div className="flex max-w-xs flex-col gap-1">
        <h2 className="text-2xl font-semibold text-foreground">Hallo, wie geht es dir?</h2>
        <p className="text-sm text-muted-foreground">
          Schreib einfach los — ich höre zu und wir nehmen uns ruhig Zeit.
        </p>
      </div>

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <Button type="button" variant="secondary" className="h-12 gap-2" onClick={onOpenStage}>
          <Maximize2 className="size-4" aria-hidden />
          Fokus-Ansicht
        </Button>
        <Button type="button" variant="outline" className="h-12 gap-2" onClick={onOpenBreathing}>
          <Wind className="size-4" aria-hidden />
          Kurz durchatmen
        </Button>
      </div>
    </div>
  );
}

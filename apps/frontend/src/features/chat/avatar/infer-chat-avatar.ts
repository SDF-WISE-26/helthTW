import type { ChatStatus } from "ai";
import type { ChatUIMessage } from "../chat-thread";
import type { AvatarActivity, AvatarGesture, AvatarMood } from "./avatar-contract";

export type DerivedChatAvatarState = {
  mood: AvatarMood;
  activity: AvatarActivity;
  /** Suggested one-shot gesture when a meaningful turn event occurs */
  gestureKey: string | null;
  gestureKind: AvatarGesture | null;
  /** True when the latest assistant turn triggered show_crisis */
  isCrisis: boolean;
  /** Latest assistant text (for streaming lip-sync cadence / optional TTS) */
  latestAssistantText: string;
};

function messageText(message: ChatUIMessage | undefined): string {
  if (!message) return "";
  const plain = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  if (plain) return plain;
  const material = message.parts.find((p) => p.type === "tool-show_material");
  return material?.input?.reply ?? "";
}

const EMPATHY_CUES =
  /\b(schwer|belast|tut mir leid|zehrt|zermürb|klingt|begleitet|versteh|traurig|angst|erschöpf|schlaf|einsatz|limit|viel|druck|schmerz|ruhe|zeit nehmen)\b/i;

const GROUNDING_CUES = /\b(atme|atem|durchatmen|erde|pause|runterkommen|beruhig|moment)\b/i;

const WARM_CUES =
  /\b(gut, dass|schön, dass|willkommen|gern|freut|geschafft|stark|hilft|schau gern|rausgesucht)\b/i;

function inferMoodFromGermanReply(text: string): AvatarMood {
  if (!text.trim()) return "calm";
  if (GROUNDING_CUES.test(text)) return "grounding";
  if (EMPATHY_CUES.test(text)) return "empathetic";
  if (WARM_CUES.test(text)) return "warm";
  return "calm";
}

/**
 * Derives Lio's Meta-Muse state directly from the live AI SDK chat thread,
 * typing status, and tool outputs — without needing backend prompt changes first.
 */
export function inferChatAvatarState({
  messages,
  status,
  userTyping,
  audioSpeaking,
  breathingActive,
}: {
  messages: ChatUIMessage[];
  status: ChatStatus;
  userTyping: boolean;
  audioSpeaking: boolean;
  breathingActive: boolean;
}): DerivedChatAvatarState {
  const last = messages.at(-1);
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const latestAssistantText = messageText(lastAssistant);

  const hasCrisis = Boolean(lastAssistant?.parts.some((p) => p.type === "tool-show_crisis"));

  // Acute crisis: Lio respectfully stills & steps back so emergency contacts take full focus
  if (hasCrisis) {
    return {
      mood: "calm",
      activity: "crisis_still",
      gestureKey: null,
      gestureKind: null,
      isCrisis: true,
      latestAssistantText: "",
    };
  }

  if (breathingActive) {
    return {
      mood: "grounding",
      activity: "breathing",
      gestureKey: null,
      gestureKind: null,
      isCrisis: false,
      latestAssistantText,
    };
  }

  // Empty chat -> warm welcoming presence
  if (messages.length === 0) {
    if (userTyping) {
      return {
        mood: "listening",
        activity: "listening",
        gestureKey: "typing-empty",
        gestureKind: "nod",
        isCrisis: false,
        latestAssistantText: "",
      };
    }
    return {
      mood: "warm",
      activity: audioSpeaking ? "speaking" : "idle",
      gestureKey: "welcome",
      gestureKind: "wave",
      isCrisis: false,
      latestAssistantText: "",
    };
  }

  const lastIsAssistant = last?.role === "assistant";
  const lastHasMaterial = Boolean(
    lastIsAssistant &&
    last.parts.some((p) => p.type === "tool-show_material" && p.state === "output-available"),
  );
  const lastHasText = lastIsAssistant && messageText(last).length > 0;

  // Model submitted or waiting for first token -> thoughtful chin/head-tilt
  if (status === "submitted" || (status === "streaming" && (!lastIsAssistant || !lastHasText))) {
    return {
      mood: "thinking",
      activity: "thinking",
      gestureKey: `think-${last?.id ?? "pending"}`,
      gestureKind: "chin_think",
      isCrisis: false,
      latestAssistantText,
    };
  }

  // Streaming assistant reply -> expressive talking with contextual German mood
  if (status === "streaming" && lastIsAssistant) {
    const mood = inferMoodFromGermanReply(latestAssistantText);
    return {
      mood,
      activity: "speaking",
      gestureKey: mood === "empathetic" ? `emp-${last.id}` : `speak-${last.id}`,
      gestureKind: mood === "empathetic" ? "heart" : "open_hands",
      isCrisis: false,
      latestAssistantText,
    };
  }

  // Audio playback active (TTS or sample)
  if (audioSpeaking) {
    const mood = inferMoodFromGermanReply(latestAssistantText);
    return {
      mood,
      activity: "speaking",
      gestureKey: null,
      gestureKind: null,
      isCrisis: false,
      latestAssistantText,
    };
  }

  // User actively typing -> attentive Meta-Muse listening lean + subtle nod
  if (userTyping) {
    return {
      mood: "listening",
      activity: "listening",
      gestureKey: `listen-${messages.length}`,
      gestureKind: "nod",
      isCrisis: false,
      latestAssistantText,
    };
  }

  // Settled after an assistant message with material cards -> warm offering posture
  if (lastHasMaterial && last) {
    return {
      mood: "warm",
      activity: "idle",
      gestureKey: `offer-${last.id}`,
      gestureKind: "offer",
      isCrisis: false,
      latestAssistantText,
    };
  }

  // Settled empathetic or calm reply
  const settledMood = inferMoodFromGermanReply(latestAssistantText);
  return {
    mood: settledMood,
    activity: "idle",
    gestureKey: settledMood === "empathetic" && last ? `heart-${last.id}` : null,
    gestureKind: settledMood === "empathetic" ? "heart" : null,
    isCrisis: false,
    latestAssistantText,
  };
}

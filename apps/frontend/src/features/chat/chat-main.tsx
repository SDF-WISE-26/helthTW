import { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport } from "ai";
import { ChatEmpty } from "./chat-empty";
import { ChatThread, type ChatUIMessage } from "./chat-thread";
import { ChatInput } from "./chat-input";
import { ChatError } from "@/features/chat/chat-error.tsx";
import { ChatAiNotice } from "@/features/chat/chat-ai-notice.tsx";
import { api } from "@/api";
import { getAccountId } from "@/features/account/account-id";
import { chatCatalog } from "./chat-catalog";
import { chatHistoryQuery, deleteChatHistory } from "./chat-history";
import {
  AvatarDock,
  AvatarStage,
  inferChatAvatarState,
  useAvatarAudio,
  type AvatarGaze,
  type AvatarGesture,
  type AvatarGestureEvent,
} from "./avatar";

const transport = new DefaultChatTransport<ChatUIMessage>({
  api: api.api.v1.chat.$path(),
  headers: () => ({ "X-Account-Id": getAccountId() }),
  prepareSendMessagesRequest: ({ messages }) => ({
    // only send latest message + catalog to backend
    body: { message: messages.at(-1), catalog: chatCatalog },
  }),
});

export type ChatViewMode = "chat" | "stage";

export type ChatMainProps = {
  mode?: ChatViewMode;
  initialBreathing?: boolean;
  onModeChange?: (mode: ChatViewMode, opts?: { breathe?: boolean }) => void;
};

export function ChatMain({ mode, initialBreathing = false, onModeChange }: ChatMainProps) {
  const history = useQuery(chatHistoryQuery);
  const [uncontrolledMode, setUncontrolledMode] = useState<ChatViewMode>(mode ?? "chat");
  const [uncontrolledBreathing, setUncontrolledBreathing] = useState(initialBreathing);

  const activeMode = onModeChange ? (mode ?? "chat") : uncontrolledMode;
  const activeBreathing = onModeChange ? initialBreathing : uncontrolledBreathing;

  const switchMode = useCallback(
    (next: ChatViewMode, opts?: { breathe?: boolean }) => {
      if (onModeChange) {
        onModeChange(next, opts);
      } else {
        setUncontrolledMode(next);
        setUncontrolledBreathing(Boolean(opts?.breathe));
      }
    },
    [onModeChange],
  );

  // Full Focus / Meta-Muse Avatar Stage works immediately even while history loads or backend is offline
  if (activeMode === "stage") {
    const latestAssistant = history.data
      ? [...history.data].reverse().find((m) => m.role === "assistant")
      : undefined;
    const latestReply = latestAssistant?.parts
      .map((p) => (p.type === "text" ? p.text : ""))
      .join("")
      .trim();

    return (
      <div className="-m-4 flex min-h-0 flex-1 flex-col">
        <ChatAiNotice />
        <AvatarStage
          latestReply={latestReply || undefined}
          initialBreathing={activeBreathing}
          onBackToChat={() => switchMode("chat")}
        />
      </div>
    );
  }

  return (
    <div className="-m-4 flex min-h-0 flex-1 flex-col">
      <ChatAiNotice />
      {history.data ? (
        <ChatSession
          initialMessages={history.data}
          onOpenStage={(opts) => switchMode("stage", opts)}
        />
      ) : (
        <ChatLoadingOrOffline
          isError={history.isError}
          error={history.error}
          onRetry={() => void history.refetch()}
          onOpenStage={(opts) => switchMode("stage", opts)}
        />
      )}
    </div>
  );
}

function ChatLoadingOrOffline({
  isError,
  error,
  onRetry,
  onOpenStage,
}: {
  isError: boolean;
  error: Error | null;
  onRetry: () => void;
  onOpenStage: (opts?: { breathe?: boolean }) => void;
}) {
  const meterRef = useRef<HTMLDivElement>(null);
  const gaze = useRef<AvatarGaze>({ x: 0, y: 0 });
  const { visemes, micLevel } = useAvatarAudio(meterRef);
  const [gesture, setGesture] = useState<AvatarGestureEvent | null>(null);

  return (
    <>
      <AvatarDock
        mood="calm"
        activity="idle"
        gesture={gesture}
        visemes={visemes}
        gaze={gaze}
        micLevel={micLevel}
        voiceEnabled={false}
        onToggleVoice={() => onOpenStage()}
        onOpenStage={() => onOpenStage()}
        onOpenBreathing={() => onOpenStage({ breathe: true })}
        isCrisis={false}
      />
      <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        {isError && (
          <p className="max-w-xs text-sm text-muted-foreground">
            Der Chat-Server ist gerade nicht erreichbar. Du kannst Lio trotzdem direkt in der
            Fokus-Ansicht testen.
          </p>
        )}
      </div>
      <div className="p-4">
        {isError && error && <ChatError error={error} onRetry={onRetry} />}
        <ChatInput
          disabled
          onSend={() => {}}
          onDeleteHistory={async () => {}}
          hasHistory={false}
          onMicClick={() => {
            setGesture({ id: Date.now(), kind: "nod", startedAt: performance.now() });
            onOpenStage();
          }}
        />
      </div>
    </>
  );
}

function ChatSession({
  initialMessages,
  onOpenStage,
}: {
  initialMessages: ChatUIMessage[];
  onOpenStage: (opts?: { breathe?: boolean }) => void;
}) {
  const queryClient = useQueryClient();
  const [historyIds] = useState(() => new Set(initialMessages.map((m) => m.id)));
  const [userTyping, setUserTyping] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const meterRef = useRef<HTMLDivElement>(null);
  const gaze = useRef<AvatarGaze>({ x: 0, y: 0 });
  const gestureSeq = useRef(1);
  const lastGestureKey = useRef<string | null>(null);
  const lastSpokenMessageId = useRef<string | null>(null);

  const [gesture, setGesture] = useState<AvatarGestureEvent | null>(null);

  const triggerGesture = useCallback((kind: AvatarGesture) => {
    gestureSeq.current += 1;
    setGesture({ id: gestureSeq.current, kind, startedAt: performance.now() });
  }, []);

  const { visemes, micLevel, speaking, speakPhrase, driveStreamingText, stopSpeaking } =
    useAvatarAudio(meterRef);

  const { messages, setMessages, sendMessage, status, error, regenerate, clearError } =
    useChat<ChatUIMessage>({
      transport,
      messages: initialMessages,
      onFinish: ({ messages: finished, isError, isAbort }) => {
        if (isError || isAbort) return;
        queryClient.setQueryData(chatHistoryQuery.queryKey, finished);
      },
    });
  const busy = status === "submitted" || status === "streaming";

  const derived = inferChatAvatarState({
    messages,
    status,
    userTyping,
    audioSpeaking: speaking,
    breathingActive: false,
  });

  // Trigger expressive one-shot gestures cleanly whenever a new meaningful chat event occurs
  useEffect(() => {
    if (
      derived.gestureKey &&
      derived.gestureKind &&
      derived.gestureKey !== lastGestureKey.current
    ) {
      lastGestureKey.current = derived.gestureKey;
      triggerGesture(derived.gestureKind);
    }
  }, [derived.gestureKey, derived.gestureKind, triggerGesture]);

  // Drive smooth visual lip-sync while the assistant text streams in
  useEffect(() => {
    const isStreamingText =
      status === "streaming" && !derived.isCrisis && derived.latestAssistantText.length > 0;
    driveStreamingText(derived.latestAssistantText, isStreamingText);
  }, [derived.isCrisis, derived.latestAssistantText, driveStreamingText, status]);

  // Opt-in voice readout when an assistant turn finishes cleanly
  useEffect(() => {
    if (!voiceEnabled || derived.isCrisis || status !== "ready") return;
    const last = messages.at(-1);
    if (!last || last.role !== "assistant" || historyIds.has(last.id)) return;
    if (lastSpokenMessageId.current === last.id) return;
    if (!derived.latestAssistantText.trim()) return;

    lastSpokenMessageId.current = last.id;
    speakPhrase(derived.latestAssistantText, { audible: true });
  }, [
    derived.isCrisis,
    derived.latestAssistantText,
    historyIds,
    messages,
    speakPhrase,
    status,
    voiceEnabled,
  ]);

  // Stop any audio immediately on crisis
  useEffect(() => {
    if (derived.isCrisis) {
      stopSpeaking();
    }
  }, [derived.isCrisis, stopSpeaking]);

  async function deleteHistory() {
    stopSpeaking();
    await deleteChatHistory();
    setMessages([]);
    clearError();
    queryClient.setQueryData(chatHistoryQuery.queryKey, []);
  }

  return (
    <>
      {messages.length > 0 && (
        <AvatarDock
          mood={derived.mood}
          activity={derived.activity}
          gesture={gesture}
          visemes={visemes}
          gaze={gaze}
          micLevel={micLevel}
          voiceEnabled={voiceEnabled}
          onToggleVoice={() => {
            if (voiceEnabled) stopSpeaking();
            setVoiceEnabled((prev) => !prev);
          }}
          onOpenStage={() => onOpenStage()}
          onOpenBreathing={() => onOpenStage({ breathe: true })}
          isCrisis={derived.isCrisis}
        />
      )}

      {messages.length === 0 ? (
        <ChatEmpty
          mood={derived.mood}
          activity={derived.activity}
          gesture={gesture}
          visemes={visemes}
          gaze={gaze}
          micLevel={micLevel}
          onTapAvatar={() => triggerGesture("wave")}
          onOpenStage={() => onOpenStage()}
          onOpenBreathing={() => onOpenStage({ breathe: true })}
        />
      ) : (
        <ChatThread
          messages={messages}
          historyIds={historyIds}
          status={status}
          onRetry={() => regenerate()}
        />
      )}

      <div ref={meterRef} className="p-4">
        {error && (
          <ChatError
            error={error}
            onRetry={() => {
              clearError();
              void regenerate();
            }}
            onDismiss={clearError}
          />
        )}
        <ChatInput
          disabled={busy}
          onSend={(text) => {
            stopSpeaking();
            setUserTyping(false);
            void sendMessage({ text });
          }}
          onTypingChange={setUserTyping}
          onMicClick={() => onOpenStage()}
          onDeleteHistory={deleteHistory}
          hasHistory={messages.length > 0}
        />
      </div>
    </>
  );
}

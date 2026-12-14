import { useCallback, useEffect, useRef, useState } from "react";
import { DataStreamError, DataStreamErrorReason, Room, RoomEvent, Track } from "livekit-client";
import { type ChatTools, VOICE_CATALOG_RPC, VOICE_MATERIAL_TOPIC } from "@helthtw/shared/chat";
import { api } from "@/api";
import { chatCatalog } from "./chat-catalog";
import type { ChatUIMessage } from "./chat-thread";

export type VoiceState = "idle" | "connecting" | "listening" | "thinking" | "speaking";

type SetMessages = (update: (messages: ChatUIMessage[]) => ChatUIMessage[]) => void;

const AGENT_STATES = new Set<VoiceState>(["listening", "thinking", "speaking"]);

// Spoken turns of both sides are written into the chat as text messages via setMessages.
export function useVoiceSession(setMessages: SetMessages) {
  const [state, setState] = useState<VoiceState>("idle");
  const [error, setError] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const setMessagesRef = useRef(setMessages);

  useEffect(() => {
    setMessagesRef.current = setMessages;
  }, [setMessages]);

  useEffect(() => () => void roomRef.current?.disconnect(), []);

  const stop = useCallback(() => {
    const room = roomRef.current;
    roomRef.current = null;
    setState("idle");
    void room?.disconnect();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setState("connecting");
    const room = new Room();
    roomRef.current = room;

    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === Track.Kind.Audio) document.body.append(track.attach());
    });
    room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()));
    room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
      const agentState = participant.attributes["lk.agent.state"] as VoiceState | undefined;
      if (agentState && AGENT_STATES.has(agentState)) setState(agentState);
    });
    room.on(RoomEvent.Disconnected, () => {
      if (roomRef.current !== room) return;
      roomRef.current = null;
      setState("idle");
    });

    // One stream per transcript segment: the agent's reply arrives in pieces, the user's
    // transcript as updated full texts. Either way the latest stream holds the current text.
    room.registerTextStreamHandler("lk.transcription", async (reader, { identity }) => {
      const id = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
      const role = identity === room.localParticipant.identity ? "user" : "assistant";
      let text = "";
      try {
        for await (const chunk of reader) {
          text += chunk;
          if (!text.trim()) continue;
          const message: ChatUIMessage = {
            id: `voice-${id}`,
            role,
            parts: [{ type: "text", text }],
          };
          setMessagesRef.current((prev) => {
            const index = prev.findIndex((m) => m.id === message.id);
            return index === -1 ? [...prev, message] : prev.with(index, message);
          });
        }
      } catch (e) {
        // Ending the session cuts off a transcript still arriving; the text so far stays.
        const cutOff =
          e instanceof DataStreamError && e.reason === DataStreamErrorReason.AbnormalEnd;
        if (!cutOff) throw e;
      }
    });

    room.registerRpcMethod(VOICE_CATALOG_RPC, async () => JSON.stringify(chatCatalog));

    room.registerTextStreamHandler(VOICE_MATERIAL_TOPIC, async (reader) => {
      const { input, output } = JSON.parse(await reader.readAll()) as ChatTools["show_material"];
      const message: ChatUIMessage = {
        id: `voice-material-${reader.info.id}`,
        role: "assistant",
        parts: [
          {
            type: "tool-show_material",
            toolCallId: reader.info.id,
            state: "output-available",
            input,
            output,
          },
        ],
      };
      setMessagesRef.current((prev) => [...prev, message]);
    });

    const fail = (message: string) => {
      if (roomRef.current !== room) return; // ended by the user while connecting
      roomRef.current = null;
      setState("idle");
      void room.disconnect();
      setError(message);
    };

    try {
      const res = await api.api.v1.voice.sessions.$post();
      if (!res.ok) {
        fail(
          (res.status as number) === 503
            ? "Der Sprachmodus ist gerade nicht verfügbar."
            : "Der Sprachmodus konnte nicht gestartet werden.",
        );
        return;
      }
      const { serverUrl, participantToken } = await res.json();
      await room.connect(serverUrl, participantToken);
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch (e) {
      fail(
        e instanceof Error && e.name === "NotAllowedError"
          ? "Bitte erlaube den Zugriff auf das Mikrofon."
          : "Die Verbindung für den Sprachmodus ist fehlgeschlagen.",
      );
    }
  }, []);

  return { state, error, start, stop, clearError: () => setError(null) };
}

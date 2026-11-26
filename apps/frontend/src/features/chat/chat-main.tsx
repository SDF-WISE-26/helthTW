import { useCallback, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport } from "ai";
import {
  type ConversationMessage,
  VOICE_HISTORY_MAX_CHARS,
  VOICE_HISTORY_MAX_MESSAGES,
} from "@helthtw/shared/chat";
import { ChatEmpty } from "./chat-empty";
import { ChatThread, type ChatUIMessage } from "./chat-thread";
import { textOf } from "./chat-text";
import { ChatInput } from "./chat-input";
import { ChatVoiceBar, ChatVoiceError } from "./chat-voice";
import { useVoiceSession, type VoiceTranscript } from "./chat-voice-session";
import { ChatError } from "@/features/chat/chat-error.tsx";
import { ChatAiNotice } from "@/features/chat/chat-ai-notice.tsx";
import { api } from "@/api";
import { getAccountId } from "@/features/account/account-id";
import { chatCatalog } from "./chat-catalog";
import { chatHistoryQuery, deleteChatHistory } from "./chat-history";

const transport = new DefaultChatTransport<ChatUIMessage>({
  api: api.api.v1.chat.$path(),
  headers: () => ({ "X-Account-Id": getAccountId() }),
  prepareSendMessagesRequest: ({ messages }) => ({
    // only send latest message + catalog to backend
    body: { message: messages.at(-1), catalog: chatCatalog },
  }),
});

function voiceHistory(messages: ChatUIMessage[]): ConversationMessage[] {
  return messages
    .flatMap((m) => {
      const text = textOf(m).trim().slice(0, VOICE_HISTORY_MAX_CHARS);
      return (m.role === "user" || m.role === "assistant") && text ? [{ role: m.role, text }] : [];
    })
    .slice(-VOICE_HISTORY_MAX_MESSAGES);
}

export function ChatMain() {
  const history = useQuery(chatHistoryQuery);

  return (
    <div className="-m-4 flex min-h-0 flex-1 flex-col">
      <ChatAiNotice />
      {history.data ? (
        <ChatSession initialMessages={history.data} />
      ) : (
        <>
          <div className="flex-1" />
          <div className="p-4">
            {history.isError && (
              <ChatError error={history.error} onRetry={() => void history.refetch()} />
            )}
            <ChatInput
              disabled
              onSend={() => {}}
              onVoice={() => {}}
              onDeleteHistory={async () => {}}
              hasHistory={false}
            />
          </div>
        </>
      )}
    </div>
  );
}

function ChatSession({ initialMessages }: { initialMessages: ChatUIMessage[] }) {
  const queryClient = useQueryClient();
  const [historyIds] = useState(() => new Set(initialMessages.map((m) => m.id)));
  const { messages, setMessages, sendMessage, status, error, regenerate, clearError } =
    useChat<ChatUIMessage>({
      transport,
      messages: initialMessages,
      onFinish: ({ messages, isError, isAbort }) => {
        if (isError || isAbort) return;
        queryClient.setQueryData(chatHistoryQuery.queryKey, messages);
      },
    });
  const busy = status === "submitted" || status === "streaming";

  const showTranscript = useCallback(
    ({ id, role, text }: VoiceTranscript) =>
      setMessages((prev) => {
        const message: ChatUIMessage = { id: `voice-${id}`, role, parts: [{ type: "text", text }] };
        const index = prev.findIndex((m) => m.id === message.id);
        return index === -1 ? [...prev, message] : prev.with(index, message);
      }),
    [setMessages],
  );
  const voice = useVoiceSession(showTranscript);

  async function deleteHistory() {
    await deleteChatHistory();
    setMessages([]);
    clearError();
    queryClient.setQueryData(chatHistoryQuery.queryKey, []);
  }

  return (
    <>
      {messages.length === 0 ? (
        <ChatEmpty />
      ) : (
        <ChatThread
          messages={messages}
          historyIds={historyIds}
          status={status}
          onRetry={() => regenerate()}
        />
      )}

      <div className="p-4">
        {error && (
          <ChatError
            error={error}
            onRetry={() => {
              clearError();
              regenerate();
            }}
            onDismiss={clearError}
          />
        )}
        {voice.error && <ChatVoiceError message={voice.error} onDismiss={voice.clearError} />}
        {voice.state === "idle" ? (
          <ChatInput
            disabled={busy}
            onSend={(text) => sendMessage({ text })}
            onVoice={() => void voice.start(voiceHistory(messages))}
            onDeleteHistory={deleteHistory}
            hasHistory={messages.length > 0}
          />
        ) : (
          <ChatVoiceBar state={voice.state} onStop={voice.stop} />
        )}
      </div>
    </>
  );
}

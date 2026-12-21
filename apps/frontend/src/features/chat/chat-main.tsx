import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DefaultChatTransport } from "ai";
import { ChatEmpty } from "./chat-empty";
import { ChatThread, type ChatUIMessage } from "./chat-thread";
import { ChatInput } from "./chat-input";
import { ChatVoiceBar } from "./chat-voice";
import { useVoiceSession } from "./chat-voice-session";
import { ChatError } from "@/features/chat/chat-error.tsx";
import { ChatAiNotice } from "@/features/chat/chat-ai-notice.tsx";
import { api } from "@/api";
import { accountFetch } from "@/features/account/account-fetch";
import { chatCatalog } from "./chat-catalog";
import { chatHistoryQuery, deleteChatHistory } from "./chat-history";

const transport = new DefaultChatTransport<ChatUIMessage>({
  api: api.api.v1.chat.$path(),
  fetch: accountFetch,
  prepareSendMessagesRequest: ({ messages }) => ({
    // only send latest message + catalog to backend
    body: { message: messages.at(-1), catalog: chatCatalog },
  }),
});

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
              <ChatError
                title="Chatverlauf konnte nicht geladen werden"
                error={history.error}
                onRetry={() => void history.refetch()}
              />
            )}
            <ChatInput
              disabled
              onSend={() => {}}
              onVoice={() => {}}
              incidentId={null}
              onIncidentChange={() => {}}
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
  const [incidentId, setIncidentId] = useState<number | null>(null);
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

  const voice = useVoiceSession((update) => {
    setMessages(update);
    queryClient.setQueryData(chatHistoryQuery.queryKey, (prev) => update(prev ?? []));
  });

  function send(text: string) {
    void sendMessage({
      parts: [
        ...(incidentId === null
          ? []
          : [{ type: "data-incident" as const, data: { id: incidentId } }]),
        { type: "text", text },
      ],
    });
    setIncidentId(null);
  }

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
          voiceActive={voice.state !== "idle"}
          onRetry={() => regenerate()}
        />
      )}

      <div className="p-4">
        {error && (
          <ChatError
            title="Antwort konnte nicht geladen werden"
            error={error}
            onRetry={() => {
              clearError();
              void regenerate();
            }}
            onDismiss={clearError}
          />
        )}
        {voice.error && (
          <ChatError
            title={voice.error}
            onRetry={() => void voice.start()}
            onDismiss={voice.clearError}
          />
        )}
        {voice.state === "idle" ? (
          <ChatInput
            disabled={busy}
            onSend={send}
            incidentId={incidentId}
            onIncidentChange={setIncidentId}
            onVoice={() => void voice.start()}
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

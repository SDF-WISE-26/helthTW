import { useState, type ReactNode } from "react";
import { useChat } from "@ai-sdk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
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
import { chatHistoryQuery, chatsQuery, deleteChat } from "./chat-history";
import { ChatListDrawer } from "./chat-list-drawer";

const createTransport = (chatId: string) =>
  new DefaultChatTransport<ChatUIMessage>({
    api: api.api.v1.chats[":id"].messages.$path({ param: { id: chatId } }),
    fetch: accountFetch,
    prepareSendMessagesRequest: ({ messages }) => ({
      // only send latest message + catalog to backend
      body: { message: messages.at(-1), catalog: chatCatalog },
    }),
  });

// Without an ID in the URL the last used chat opens.
export function ChatMain({ chatId }: { chatId?: string }) {
  return (
    <div className="-m-4 flex min-h-0 flex-1 flex-col">
      {chatId ? <ChatLoader key={chatId} chatId={chatId} /> : <LastChat />}
    </div>
  );
}

function LastChat() {
  const chats = useQuery(chatsQuery);
  const [newId] = useState(() => crypto.randomUUID());

  // Wait for a running refresh: the cached list may still have another chat on top.
  if (chats.data && !chats.isFetching) {
    const id = chats.data[0]?.id ?? newId;
    return <Navigate to="/chat" search={(prev) => ({ ...prev, id })} replace />;
  }
  return (
    <ChatPending>
      {chats.isError && (
        <ChatError
          title="Deine Chats konnten nicht geladen werden"
          error={chats.error}
          onRetry={() => void chats.refetch()}
        />
      )}
    </ChatPending>
  );
}

function ChatLoader({ chatId }: { chatId: string }) {
  const history = useQuery(chatHistoryQuery(chatId));

  if (history.data) return <ChatSession chatId={chatId} initialMessages={history.data} />;
  return (
    <ChatPending chatId={chatId}>
      {history.isError && (
        <ChatError
          title="Chatverlauf konnte nicht geladen werden"
          error={history.error}
          onRetry={() => void history.refetch()}
        />
      )}
    </ChatPending>
  );
}

function ChatBar({ chatId, disabled }: { chatId?: string; disabled?: boolean }) {
  return (
    <div className="flex shrink-0 items-center px-4">
      <ChatListDrawer chatId={chatId} disabled={disabled} />
      <ChatAiNotice />
    </div>
  );
}

// The chat before its messages are there, or with the error why they are not.
function ChatPending({ chatId, children }: { chatId?: string; children: ReactNode }) {
  return (
    <>
      <ChatBar chatId={chatId} />
      <div className="flex-1" />
      <div className="p-4">
        {children}
        <ChatInput
          disabled
          onSend={() => {}}
          onVoice={() => {}}
          onDeleteHistory={async () => {}}
          hasHistory={false}
        />
      </div>
    </>
  );
}

function ChatSession({
  chatId,
  initialMessages,
}: {
  chatId: string;
  initialMessages: ChatUIMessage[];
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { queryKey } = chatHistoryQuery(chatId);
  const [transport] = useState(() => createTransport(chatId));
  const [historyIds] = useState(() => new Set(initialMessages.map((m) => m.id)));
  const { messages, setMessages, sendMessage, status, error, regenerate, clearError } =
    useChat<ChatUIMessage>({
      id: chatId,
      transport,
      messages: initialMessages,
      onFinish: ({ messages, isError, isAbort }) => {
        if (isError || isAbort) return;
        queryClient.setQueryData(queryKey, messages);
      },
    });
  const busy = status === "submitted" || status === "streaming";

  const voice = useVoiceSession(chatId, (update) => {
    setMessages(update);
    queryClient.setQueryData(queryKey, (prev) => update(prev ?? []));
  });

  async function deleteHistory() {
    await deleteChat(chatId);
    queryClient.setQueryData(queryKey, []);
    void navigate({ to: "/chat", search: { id: crypto.randomUUID() }, replace: true });
  }

  return (
    <>
      <ChatBar chatId={chatId} disabled={busy} />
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
            onSend={(text) => sendMessage({ text })}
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

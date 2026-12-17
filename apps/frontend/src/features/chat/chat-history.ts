import { queryOptions } from "@tanstack/react-query";
import { api } from "@/api";
import type { ChatUIMessage } from "./chat-thread";

async function fetchChats() {
  const res = await api.api.v1.chats.$get();
  if (!res.ok) throw new Error(`Loading the chats failed: ${res.status}`);
  return (await res.json()).items;
}

// The account's chats, the last used one first (sorted by the backend).
export const chatsQuery = queryOptions({ queryKey: ["chats"], queryFn: fetchChats });

export const chatHistoryQuery = (chatId: string) =>
  queryOptions({
    queryKey: ["chats", chatId, "messages"],
    staleTime: Infinity,
    queryFn: async () => {
      const res = await api.api.v1.chats[":id"].$get({ param: { id: chatId } });
      // A new chat is only saved with its first message.
      if ((res.status as number) === 404) return [];
      if (!res.ok) throw new Error(`Loading the chat failed: ${res.status}`);
      const { messages } = await res.json();
      return messages as unknown as ChatUIMessage[];
    },
  });

export async function deleteChat(chatId: string) {
  const res = await api.api.v1.chats[":id"].$delete({ param: { id: chatId } });
  // Already gone, e.g. deleted on another device.
  if (!res.ok && (res.status as number) !== 404) {
    throw new Error(`Deleting the chat failed: ${res.status}`);
  }
}

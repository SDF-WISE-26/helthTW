import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ChatMain } from "@/features/chat";

export const Route = createFileRoute("/_tabs/chat")({
  // `?id=<uuid>` is the open chat, for a new one an ID the client picked.
  validateSearch: z.object({ id: z.uuid().optional().catch(undefined) }),
  component: Chat,
});

function Chat() {
  return <ChatMain chatId={Route.useSearch().id} />;
}

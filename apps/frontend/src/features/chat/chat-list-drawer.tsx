import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { format, isThisYear, isToday } from "date-fns";
import { de } from "date-fns/locale";
import { MenuIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { ListRowLink } from "@/components/patterns/list-row";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { ChatError } from "./chat-error";
import { chatsQuery } from "./chat-history";

function lastUsed(updatedAt: string) {
  const date = new Date(updatedAt);
  if (isToday(date)) return `Heute, ${format(date, "HH:mm")} Uhr`;
  return format(date, isThisYear(date) ? "d. MMMM" : "d. MMMM yyyy", { locale: de });
}

// The menu of the chat, a panel from the left: starting a new chat and past ones.
export function ChatListDrawer({ chatId, disabled }: { chatId?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);

  return (
    <Drawer direction="left" open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          className="-ml-3"
          disabled={disabled}
          aria-label="Deine Chats"
        >
          <MenuIcon />
        </Button>
      </DrawerTrigger>
      <DrawerContent aria-describedby={undefined}>
        <DrawerHeader className="gap-4 md:gap-4">
          <DrawerTitle>Deine Chats</DrawerTitle>
          <Button
            size="lg"
            onClick={() => {
              close();
              void navigate({ to: "/chat", search: { id: crypto.randomUUID() } });
            }}
          >
            <PlusIcon aria-hidden="true" />
            Neuer Chat
          </Button>
        </DrawerHeader>
        {/* The rows reach the panel's edges. */}
        <DrawerBody className="px-0">
          <ChatList chatId={chatId} onSelect={close} />
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}

// Mounted with each opening of the drawer, which refreshes the list.
function ChatList({ chatId, onSelect }: { chatId?: string; onSelect: () => void }) {
  const chats = useQuery(chatsQuery);

  if (!chats.data) {
    if (!chats.isError) return null;
    return (
      <div className="px-4">
        <ChatError
          title="Deine Chats konnten nicht geladen werden"
          error={chats.error}
          onRetry={() => void chats.refetch()}
        />
      </div>
    );
  }
  if (chats.data.length === 0) {
    return <p className="px-4 text-sm text-muted-foreground">Du hast noch keine Chats.</p>;
  }

  return (
    <ul className="flex flex-col">
      {chats.data.map((chat) => (
        <li key={chat.id}>
          <ListRowLink
            to="/chat"
            search={{ id: chat.id }}
            onClick={onSelect}
            aria-current={chat.id === chatId ? "page" : undefined}
            className={chat.id === chatId ? "bg-muted" : undefined}
            title={<span className="line-clamp-1 break-all">{chat.title}</span>}
            meta={lastUsed(chat.updatedAt)}
            trailing={null}
          />
        </li>
      ))}
    </ul>
  );
}

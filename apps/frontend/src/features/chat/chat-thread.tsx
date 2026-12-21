import { useEffect } from "react";
import type { ChatStatus, UIMessage } from "ai";
import type { ChatData, ChatTools } from "@helthtw/shared/chat";
import {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
  useMessageScroller,
} from "@/components/ui/message-scroller";
import { Message, MessageContent } from "@/components/ui/message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { ChatMarkdown } from "@/features/chat/chat-markdown.tsx";
import { Button } from "@/components/ui/button";
import { ChatMaterial } from "./chat-material";
import { ChatIncident } from "./chat-incident";
import { ChatCrisis } from "./chat-crisis";
import { ChatBoundary } from "./chat-boundary";
import { textOf } from "./chat-text";

export type ChatUIMessage = UIMessage<unknown, ChatData, ChatTools>;
type Part = ChatUIMessage["parts"][number];

const isCrisis = (p: Part) => p.type === "tool-show_crisis";
const isBoundary = (p: Part) => p.type === "tool-show_boundary";

// Tool results the chat shows: the picked material, the crisis banner or the contacts of a boundary reply.
// Calls still streaming show nothing yet.
const isShown = (p: Part) =>
  (p.type === "tool-show_material" ||
    p.type === "tool-show_crisis" ||
    p.type === "tool-show_boundary") &&
  p.state === "output-available";

function Thinking() {
  return (
    <MessageScrollerItem messageId="thinking">
      <Message align="start">
        <MessageContent>
          <Bubble align="start" variant="default">
            <BubbleContent role="status" aria-label="The assistant is thinking">
              <span className="flex items-center gap-1 py-1">
                <span className="size-1.5 animate-bounce rounded-full bg-current opacity-60 [animation-delay:-0.3s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-current opacity-60 [animation-delay:-0.15s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-current opacity-60" />
              </span>
            </BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}

// The last question got no reply, e.g. the app was closed while it was streaming.
function NoReply({ onRetry }: { onRetry: () => void }) {
  return (
    <MessageScrollerItem messageId="no-reply">
      <Message align="start">
        <MessageContent>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>Darauf habe ich keine Antwort...</span>
            <Button size="sm" variant="outline" onClick={onRetry}>
              Erneut versuchen
            </Button>
          </div>
        </MessageContent>
      </Message>
    </MessageScrollerItem>
  );
}

function ScrollToEndOnSend({ status }: { status: ChatStatus }) {
  const { scrollToEnd } = useMessageScroller();
  useEffect(() => {
    if (status === "submitted") scrollToEnd({ behavior: "smooth" });
  }, [status, scrollToEnd]);
  return null;
}

function ToolResult({ part, isNew }: { part: Part; isNew: boolean }) {
  if (part.type === "tool-show_material" && part.state === "output-available") {
    return <ChatMaterial selection={part.output} />;
  }
  if (part.type === "tool-show_crisis" && part.state === "output-available") {
    return <ChatCrisis autoOpen={isNew} />;
  }
  if (part.type === "tool-show_boundary" && part.state === "output-available") {
    return <ChatBoundary signal={part.output} animate={isNew} />;
  }
  return null;
}

export function ChatThread({
  messages,
  historyIds,
  status,
  voiceActive,
  onRetry,
}: {
  messages: ChatUIMessage[];
  historyIds: Set<string>;
  status: ChatStatus;
  voiceActive: boolean;
  onRetry: () => void;
}) {
  const last = messages.at(-1);
  const lastHasContent = !!last && (textOf(last).length > 0 || last.parts.some(isShown));

  const thinking =
    status === "submitted" ||
    (status === "streaming" && last?.role === "assistant" && !lastHasContent);

  const noReply = status === "ready" && !voiceActive && last?.role === "user";

  return (
    <MessageScrollerProvider autoScroll>
      <ScrollToEndOnSend status={status} />
      <MessageScroller className="min-h-0 flex-1">
        <MessageScrollerViewport className="scrollbar-none [&::-webkit-scrollbar]:hidden">
          <MessageScrollerContent className="p-4">
            {messages.map((m) => {
              const isUser = m.role === "user";
              const text = textOf(m);
              const incident = m.parts.find((p) => p.type === "data-incident");
              // only show tool outputs for ai messages and if state === output-available
              const shown = isUser ? [] : m.parts.filter(isShown);
              // a crisis drops any other tool outputs, a boundary reply drops the material
              const tools = shown.some(isCrisis)
                ? shown.filter(isCrisis)
                : shown.some(isBoundary)
                  ? shown.filter(isBoundary)
                  : shown;
              if (!isUser && !text && !tools.length) return null; // the thinking indicator covers this case

              const align = isUser ? "end" : "start";
              return (
                <MessageScrollerItem key={m.id} messageId={m.id}>
                  <Message align={align}>
                    <MessageContent>
                      {text && !tools.some(isBoundary) && (
                        <Bubble align={align} variant={isUser ? "muted" : "default"}>
                          {isUser ? (
                            <BubbleContent className="flex flex-col gap-2 whitespace-pre-wrap">
                              {incident && <ChatIncident id={incident.data.id} />}
                              {text}
                            </BubbleContent>
                          ) : (
                            <BubbleContent>
                              <ChatMarkdown>{text}</ChatMarkdown>
                            </BubbleContent>
                          )}
                        </Bubble>
                      )}
                      {tools.map((part, i) => (
                        <ToolResult key={i} part={part} isNew={!historyIds.has(m.id)} />
                      ))}
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              );
            })}
            {thinking && <Thinking />}
            {noReply && <NoReply onRetry={onRetry} />}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}

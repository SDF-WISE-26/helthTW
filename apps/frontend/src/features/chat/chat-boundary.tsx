import { useEffect, useState } from "react";
import type { BoundarySignal } from "@helthtw/shared/chat";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { ChatMarkdown } from "./chat-markdown";
import { ChatMaterial } from "./chat-material";

const WORD_DELAY_MS = 30;

// Reveals the text word by word, like a streamed reply. Old messages show at once.
function useTyped(text: string, animate: boolean) {
  const words = text.split(/(?<=\s)/);
  const [count, setCount] = useState(animate ? 0 : words.length);

  useEffect(() => {
    if (count >= words.length) return;
    const id = setTimeout(() => setCount((c) => c + 1), WORD_DELAY_MS);
    return () => clearTimeout(id);
  }, [count, words.length]);

  return { typed: words.slice(0, count).join(""), done: count >= words.length };
}

// The fixed reply to a boundary question: the text the backend picked, then its contacts.
export function ChatBoundary({ signal, animate }: { signal: BoundarySignal; animate: boolean }) {
  const { typed, done } = useTyped(signal.message, animate);

  return (
    <>
      <Bubble align="start" variant="default">
        <BubbleContent>
          <ChatMarkdown>{typed}</ChatMarkdown>
        </BubbleContent>
      </Bubble>
      {done && <ChatMaterial selection={{ itemIds: [], contactIds: signal.contactIds }} />}
    </>
  );
}

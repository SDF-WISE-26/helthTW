import { useRef, useState } from "react";
import { ArrowUpIcon, AudioLinesIcon, MicIcon } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import * as React from "react";
import { ChatActionsMenu } from "./chat-actions-menu";
import { ChatIncident } from "./chat-incident";

type ChatInputProps = {
  onSend: (text: string) => void;
  onVoice: () => void;
  incidentId: number | null;
  onIncidentChange: (incidentId: number | null) => void;
  onDeleteHistory: () => Promise<void>;
  hasHistory: boolean;
  disabled?: boolean;
};

export function ChatInput({
  onSend,
  onVoice,
  incidentId,
  onIncidentChange,
  onDeleteHistory,
  hasHistory,
  disabled,
}: ChatInputProps) {
  const [text, setText] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const hasText = text.trim().length > 0;
  const canSend = hasText && !disabled;
  const canDictate = !hasText && !disabled;

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  function handleMic() {
    // TODO: speech to text
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit}>
      <InputGroup>
        {incidentId !== null && (
          <InputGroupAddon align="block-start">
            <ChatIncident id={incidentId} onRemove={() => onIncidentChange(null)} />
          </InputGroupAddon>
        )}
        <InputGroupTextarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={incidentId === null ? "Tippe etwas..." : "Schreib etwas dazu..."}
          className="p-3"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
        />
        <InputGroupAddon align="block-end">
          <ChatActionsMenu
            onAttachIncident={onIncidentChange}
            onDeleteHistory={onDeleteHistory}
            hasHistory={hasHistory}
            disabled={disabled}
          />
          <InputGroupButton
            type="button"
            size="icon-sm"
            variant="default"
            className="ml-auto rounded-full"
            disabled={!canDictate}
            onClick={handleMic}
            aria-label="Nachricht diktieren"
          >
            <MicIcon />
          </InputGroupButton>
          {hasText ? (
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              className="rounded-full"
              disabled={!canSend}
              aria-label="Abschicken"
            >
              <ArrowUpIcon />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="button"
              size="icon-sm"
              variant="default"
              className="rounded-full"
              disabled={disabled}
              onClick={onVoice}
              aria-label="Sprachmodus starten"
            >
              <AudioLinesIcon />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

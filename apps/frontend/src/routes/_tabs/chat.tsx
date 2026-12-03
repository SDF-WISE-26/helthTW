import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ChatMain } from "@/features/chat";

const searchSchema = z.object({
  mode: z.enum(["chat", "stage"]).optional().catch(undefined),
  breathe: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute("/_tabs/chat")({
  validateSearch: searchSchema,
  component: Chat,
});

function Chat() {
  const navigate = Route.useNavigate();
  const { mode, breathe } = Route.useSearch();

  return (
    <ChatMain
      mode={mode ?? "chat"}
      initialBreathing={Boolean(breathe)}
      onModeChange={(nextMode, opts) => {
        void navigate({
          search: (prev) => ({
            ...prev,
            mode: nextMode === "stage" ? "stage" : undefined,
            breathe: opts?.breathe ? true : undefined,
          }),
          replace: true,
        });
      }}
    />
  );
}

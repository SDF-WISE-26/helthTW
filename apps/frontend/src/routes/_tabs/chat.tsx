import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ChatMain } from "@/features/chat";

const AvatarPrototype = import.meta.env.DEV
  ? lazy(() => import("@/features/chat/avatar-prototype/avatar-prototype"))
  : null;

export const Route = createFileRoute("/_tabs/chat")({
  validateSearch: (search): { variant?: "kiesel" } => ({
    variant: import.meta.env.DEV && search.variant === "kiesel" ? "kiesel" : undefined,
  }),
  component: Chat,
});

function Chat() {
  const { variant } = Route.useSearch();

  if (AvatarPrototype && variant) {
    return (
      <Suspense>
        <AvatarPrototype />
      </Suspense>
    );
  }

  return <ChatMain />;
}

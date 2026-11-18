import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ChatMain } from "@/features/chat";

const AvatarPrototype = import.meta.env.DEV
  ? lazy(() => import("@/features/chat/avatar-prototype/avatar-prototype"))
  : null;

type AvatarVariant = "kiesel" | "kiesel-3d";

export const Route = createFileRoute("/_tabs/chat")({
  validateSearch: ({ variant }): { variant?: AvatarVariant } => ({
    variant:
      import.meta.env.DEV && (variant === "kiesel" || variant === "kiesel-3d")
        ? variant
        : undefined,
  }),
  component: Chat,
});

function Chat() {
  const { variant } = Route.useSearch();

  if (AvatarPrototype && variant) {
    return (
      <Suspense>
        <AvatarPrototype threeDimensional={variant === "kiesel-3d"} />
      </Suspense>
    );
  }

  return <ChatMain />;
}

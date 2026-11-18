import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { ChatMain } from "@/features/chat";
import { AVATAR_VARIANTS } from "@/features/chat/avatar-prototype/avatar-variants";
import type { AvatarVariant } from "@/features/chat/avatar-prototype/avatar-variants";

const AvatarPrototype = import.meta.env.DEV
  ? lazy(() => import("@/features/chat/avatar-prototype/avatar-prototype"))
  : null;

export const Route = createFileRoute("/_tabs/chat")({
  validateSearch: (search): { variant?: AvatarVariant } => ({
    variant: import.meta.env.DEV
      ? AVATAR_VARIANTS.find(({ id }) => id === search.variant)?.id
      : undefined,
  }),
  component: Chat,
});

function Chat() {
  const { variant } = Route.useSearch();
  const navigate = Route.useNavigate();

  if (AvatarPrototype && variant) {
    return (
      <Suspense>
        <AvatarPrototype
          variant={variant}
          onVariantChange={(next) => void navigate({ search: { variant: next }, replace: true })}
        />
      </Suspense>
    );
  }

  return <ChatMain />;
}

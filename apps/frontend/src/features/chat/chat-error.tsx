import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";

type ChatErrorProps = {
  title: string;
  error?: Error;
  onRetry: () => void;
  onDismiss?: () => void;
};

// backend responds with { error: { code, message } }, and useChat puts that body into error.message
// if response isn't parseable, the request never got a proper response from the server (network issue).
function hasApiCode(error: Error): boolean {
  try {
    return !!JSON.parse(error.message)?.error?.code;
  } catch {
    return false;
  }
}

export function ChatError({ title, error, onRetry, onDismiss }: ChatErrorProps) {
  const description = !error
    ? undefined
    : hasApiCode(error)
      ? "Versuche es in ein paar Minuten noch einmal."
      : "Prüfe deine Verbindung und versuche es erneut.";

  return (
    <div className="mb-3">
      <StatusBanner
        tone="reach"
        title={title}
        description={description}
        action={
          <>
            <Button size="sm" variant="link" onClick={onRetry}>
              Erneut versuchen
            </Button>
            {onDismiss && (
              <Button size="sm" variant="ghost" onClick={onDismiss}>
                Verwerfen
              </Button>
            )}
          </>
        }
      />
    </div>
  );
}

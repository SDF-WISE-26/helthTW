import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";

type ChatErrorProps = {
  error: Error | string;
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

export function ChatError({ error, onRetry, onDismiss }: ChatErrorProps) {
  const description =
    typeof error === "string"
      ? error
      : hasApiCode(error)
        ? "Dein Helfer ist leider zur Zeit nicht verfügbar. Bitte versuche es später erneut."
        : "Der Server konnte nicht erreicht werden. Überprüfe deine Verbindung und versuche es erneut.";

  return (
    <div className="mb-3">
      <StatusBanner
        tone="reach"
        title="Etwas ist falsch..."
        description={description}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={onRetry}>
              Erneut versuchen
            </Button>
            {onDismiss && (
              <Button size="sm" variant="ghost" onClick={onDismiss}>
                Verwerfen
              </Button>
            )}
          </div>
        }
      />
    </div>
  );
}

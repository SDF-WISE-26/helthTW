import { Link, useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HelpButton } from "./help-button";

// Top-level screens show the app name, every other screen a back button. A link can ask for the
// back button on a top-level screen too, by setting `back` in its state: the incident's chat
// button does, so the chat leads back to the incident. Opened from the tab bar it stays as is.
const TOP_LEVEL_PATHS = ["/", "/info", "/chat"];

declare module "@tanstack/react-router" {
  interface HistoryState {
    back?: boolean;
  }
}

export function AppHeader() {
  const { pathname, state } = useLocation();
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  // A deep link has no history in the app: back would do nothing or leave it, so go home.
  // Replace, so the browser's back on home does not return to the screen just left.
  const back = () =>
    canGoBack ? router.history.back() : void navigate({ to: "/", replace: true });

  return (
    // Own transition name: otherwise named elements (topic header) are lifted above it mid-transition.
    <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background px-4 [view-transition-name:app-header]">
      {TOP_LEVEL_PATHS.includes(pathname) && !state.back ? (
        <span className="font-semibold">helthTW</span>
      ) : (
        <Button
          variant="ghost"
          size="icon-lg"
          // The arrow lines up with the content edge, the tap area reaches into the padding.
          className="-ml-3"
          aria-label="Zurück"
          onClick={back}
        >
          <ArrowLeft />
        </Button>
      )}
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="icon-lg" aria-label="Einstellungen">
          <Link to="/settings">
            <Settings />
          </Link>
        </Button>
        <HelpButton />
      </div>
    </header>
  );
}

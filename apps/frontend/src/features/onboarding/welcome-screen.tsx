import { onboardingContent as content } from "@/content/onboarding";
import { Button } from "@/components/ui/button";
import { ConnectPasskey } from "@/features/account/connect-passkey";
import { OnboardingActions, OnboardingScreen } from "./onboarding-layout";

type WelcomeScreenProps = {
  onContinue: () => void;
};

export function WelcomeScreen({ onContinue }: WelcomeScreenProps) {
  return (
    <OnboardingScreen
      title={content.welcome.title}
      description={content.welcome.description}
      actions={
        <div className="flex flex-col gap-2">
          <OnboardingActions onContinue={onContinue} />
          <ConnectPasskey
            trigger={(props) => (
              <Button {...props} variant="ghost" size="lg">
                Schon einen Account? Mit Passkey verbinden
              </Button>
            )}
          />
        </div>
      }
    >
      <div className="flex justify-center py-8">
        {/* TODO (#171): Replace placeholder with the final app logo. */}
        <img src="/favicon.svg" alt="" className="size-20" />
      </div>
    </OnboardingScreen>
  );
}

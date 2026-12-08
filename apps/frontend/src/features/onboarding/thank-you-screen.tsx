import { onboardingContent as content } from "@/content/onboarding";
import { InstallHint } from "@/features/install/install-hint";
import { OnboardingActions, OnboardingScreen } from "./onboarding-layout";

type Props = {
  onContinue: () => void;
};

export function ThankYouScreen({ onContinue }: Props) {
  return (
    <OnboardingScreen
      title={content.thankYou.title}
      description={content.thankYou.description}
      actions={
        <div className="flex flex-col gap-4">
          <InstallHint dismissible />
          <OnboardingActions onContinue={onContinue} continueLabel={content.actions.start} />
        </div>
      }
    />
  );
}

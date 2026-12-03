import { Controller, useWatch } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { FieldError } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { onboardingContent as content } from "@/content/onboarding";
import { professionValues } from "@helthtw/shared/accounts";
import { OnboardingActions, OnboardingScreen } from "./onboarding-layout";
import type { UsageSelection } from "./usage-selection-form";

type Props = {
  form: UseFormReturn<UsageSelection>;
  onContinue: () => void;
};

export function UsageSelectionScreen({ form, onContinue }: Props) {
  const { control, handleSubmit, setValue, clearErrors, formState } = form;
  const usageMode = useWatch({ control, name: "usageMode" });
  const hasError = Boolean(formState.errors.profession);

  const handleContinue = handleSubmit(() => {
    // TODO (#95): Submit the validated profession once backend profile persistence is available.
    onContinue();
  });

  return (
    <OnboardingScreen
      title={content.title}
      actions={<OnboardingActions form="onboarding-usage-selection" disabled={!usageMode} />}
    >
      <form id="onboarding-usage-selection" onSubmit={handleContinue} noValidate>
        <fieldset>
          <legend className="mb-4 text-muted-foreground">{content.usageDescription}</legend>
          <Controller
            name="usageMode"
            control={control}
            render={({ field }) => (
              <ChoiceGroup
                name={field.name}
                value={field.value ?? ""}
                onValueChange={(value) => {
                  field.onChange(value);
                  if (value === "explore") {
                    setValue("profession", null);
                    clearErrors("profession");
                  }
                }}
              >
                <ChoiceCard value="explore" label={content.explore} />
                {/* TODO (#95): Define the purpose and required/optional status of profile fields before adding age or gender from the mockup. */}
                <ChoiceCard value="professional" label={content.professional} invalid={hasError}>
                  <Controller
                    name="profession"
                    control={control}
                    render={({ field, fieldState }) => (
                      <Select value={field.value ?? ""} onValueChange={field.onChange}>
                        <SelectTrigger
                          ref={field.ref}
                          onBlur={field.onBlur}
                          className="w-full bg-card data-[size=default]:h-12"
                          aria-label={content.professionPlaceholder}
                          aria-invalid={fieldState.invalid}
                          aria-describedby={hasError ? "onboarding-profession-error" : undefined}
                        >
                          <SelectValue placeholder={content.professionPlaceholder} />
                        </SelectTrigger>
                        <SelectContent>
                          {professionValues.map((role) => (
                            <SelectItem key={role} value={role} className="min-h-11 py-2">
                              {content.professions[role]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {hasError && (
                    <FieldError id="onboarding-profession-error" className="mt-3">
                      {content.professionError}
                    </FieldError>
                  )}
                </ChoiceCard>
              </ChoiceGroup>
            )}
          />
        </fieldset>
      </form>
    </OnboardingScreen>
  );
}

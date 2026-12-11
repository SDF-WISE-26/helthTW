import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ChoiceCard, ChoiceGroup } from "@/components/patterns/choice";
import { FieldError } from "@/components/ui/field";
import { accountContent } from "@/content/account";
import { onboardingContent as content } from "@/content/onboarding";
import { accountQuery, useUpdateAccount } from "@/features/account/account";
import { ProfessionSelect } from "@/features/account/profession-select";
import { OnboardingActions, OnboardingScreen } from "./onboarding-layout";
import { usageSelectionSchema, type UsageSelection } from "./usage-selection-form";

type Props = {
  onContinue: () => void;
};

export function UsageSelectionScreen({ onContinue }: Props) {
  const { data: account } = useQuery(accountQuery);
  const saveProfile = useUpdateAccount();
  const form = useForm<UsageSelection>({
    resolver: zodResolver(usageSelectionSchema),
    defaultValues: {
      profession: account?.profession ?? null,
    },
  });
  const { control, handleSubmit, setValue, clearErrors, formState, getValues } = form;

  useEffect(() => {
    if (!account?.profession || getValues("profession") !== null) return;
    setValue("profession", account.profession);
  }, [account?.profession, getValues, setValue]);

  const usageMode = useWatch({ control, name: "usageMode" });
  const hasProfessionError = Boolean(formState.errors.profession);
  const hasSaveError = usageMode === "professional" && saveProfile.isError;
  const hasError = hasProfessionError || hasSaveError;

  const handleContinue = handleSubmit(
    (selection) => {
      if (selection.usageMode === "explore") {
        onContinue();
        return;
      }

      saveProfile.mutate({ profession: selection.profession }, { onSuccess: onContinue });
    },
    () => saveProfile.reset(),
  );

  return (
    <OnboardingScreen
      title={content.title}
      actions={
        <OnboardingActions
          form="onboarding-usage-selection"
          disabled={!usageMode || saveProfile.isPending}
          continueLabel={
            saveProfile.isPending ? accountContent.actions.saving : content.actions.continue
          }
        />
      }
    >
      <form id="onboarding-usage-selection" onSubmit={handleContinue} noValidate>
        <fieldset disabled={saveProfile.isPending}>
          <legend className="mb-4 text-muted-foreground">{content.usageDescription}</legend>
          <Controller
            name="usageMode"
            control={control}
            render={({ field }) => (
              <ChoiceGroup
                name={field.name}
                value={field.value ?? ""}
                onValueChange={(value) => {
                  saveProfile.reset();
                  field.onChange(value);
                  if (value === "explore") clearErrors("profession");
                }}
              >
                <ChoiceCard value="explore" label={content.explore} />
                {/* TODO (#95): Define the purpose and required/optional status of profile fields before adding age or gender from the mockup. */}
                <ChoiceCard value="professional" label={content.professional} invalid={hasError}>
                  <Controller
                    name="profession"
                    control={control}
                    render={({ field, fieldState }) => (
                      <ProfessionSelect
                        ref={field.ref}
                        value={field.value}
                        onValueChange={(value) => {
                          saveProfile.reset();
                          field.onChange(value);
                        }}
                        onBlur={field.onBlur}
                        disabled={saveProfile.isPending}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          hasProfessionError
                            ? "onboarding-profession-error"
                            : hasSaveError
                              ? "onboarding-save-error"
                              : undefined
                        }
                      />
                    )}
                  />
                  {hasProfessionError && (
                    <FieldError id="onboarding-profession-error" className="mt-3">
                      {content.professionError}
                    </FieldError>
                  )}
                  {hasSaveError && !hasProfessionError && (
                    <FieldError id="onboarding-save-error" className="mt-3">
                      {accountContent.profile.saveError}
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

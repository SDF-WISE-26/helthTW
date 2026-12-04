import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { cn } from "cn";
import { FieldError } from "@/components/ui/field";
import { accountContent } from "@/content/account";
import { onboardingContent as content } from "@/content/onboarding";
import { accountQuery, useUpdateAccount } from "@/features/account/account";
import { ACCOUNT_ID_KEY } from "@/features/account/account-id";
import { ProfessionSelect } from "@/features/account/profession-select";
import { OnboardingActions, OnboardingCard, OnboardingScreen } from "./onboarding-layout";
import { usageSelectionSchema, type UsageSelection } from "./usage-selection-form";

type Props = {
  onContinue: () => void;
};

const selectedCardClassName =
  "border-green-600 bg-green-50 dark:border-green-500 dark:bg-green-950/40";

export function UsageSelectionScreen({ onContinue }: Props) {
  const [existingAccountId] = useState(() => localStorage.getItem(ACCOUNT_ID_KEY));
  const { data } = useQuery({ ...accountQuery, enabled: Boolean(existingAccountId) });
  const account = existingAccountId ? data : undefined;
  const saveProfile = useUpdateAccount();
  const form = useForm<UsageSelection>({
    resolver: zodResolver(usageSelectionSchema),
    defaultValues: {
      profession: account?.profession ?? null,
    },
  });
  const { control, register, handleSubmit, setValue, clearErrors, formState, getValues } = form;

  useEffect(() => {
    if (!account?.profession || getValues("profession") !== null) return;
    setValue("profession", account.profession);
  }, [account?.profession, getValues, setValue]);

  const [usageMode, profession] = useWatch({ control, name: ["usageMode", "profession"] });
  const usageModeField = register("usageMode", {
    onChange: () => saveProfile.reset(),
  });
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
        <fieldset className="space-y-4" disabled={saveProfile.isPending}>
          <legend className="mb-4 text-muted-foreground">{content.usageDescription}</legend>
          <OnboardingCard
            className={usageMode === "explore" ? selectedCardClassName : undefined}
            contentClassName="p-0"
          >
            <label className="flex cursor-pointer items-start gap-3 p-5">
              <input
                {...usageModeField}
                type="radio"
                value="explore"
                checked={usageMode === "explore"}
                onChange={(event) => {
                  void usageModeField.onChange(event);
                  clearErrors("profession");
                }}
                className="mt-1 size-4 shrink-0 accent-green-600 dark:accent-green-500"
              />
              <span>{content.explore}</span>
            </label>
          </OnboardingCard>
          {/* TODO (#95): Define the purpose and required/optional status of profile fields before adding age or gender from the mockup. */}
          <OnboardingCard
            className={cn(
              usageMode === "professional" &&
                profession !== null &&
                !hasError &&
                selectedCardClassName,
              hasError && "border-destructive",
            )}
            contentClassName="space-y-0 p-0"
          >
            <label className="flex cursor-pointer items-start gap-3 p-5">
              <input
                {...usageModeField}
                type="radio"
                value="professional"
                checked={usageMode === "professional"}
                className="mt-1 size-4 shrink-0 accent-current"
              />
              <span>{content.professional}</span>
            </label>

            {usageMode === "professional" && (
              <div className="px-5 pb-5">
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
              </div>
            )}
            {hasSaveError && !hasProfessionError && (
              <p
                id="onboarding-save-error"
                role="alert"
                className="px-5 pb-5 text-sm text-destructive"
              >
                {accountContent.profile.saveError}
              </p>
            )}
          </OnboardingCard>
        </fieldset>
      </form>
    </OnboardingScreen>
  );
}

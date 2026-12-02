import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm, useWatch } from "react-hook-form";
import { cn } from "cn";
import { FieldError } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { onboardingContent as content } from "@/content/onboarding";
import { accountQuery, updateAccount } from "@/features/account/account";
import { ACCOUNT_ID_KEY } from "@/features/account/account-id";
import { professionValues } from "@helthtw/shared/accounts";
import { OnboardingActions, OnboardingCard, OnboardingScreen } from "./onboarding-layout";
import { usageSelectionSchema, type UsageSelection } from "./usage-selection-form";

type Props = {
  onContinue: () => void;
};

const selectedCardClassName =
  "border-green-600 bg-green-50 dark:border-green-500 dark:bg-green-950/40";

export function UsageSelectionScreen({ onContinue }: Props) {
  const queryClient = useQueryClient();
  const [existingAccountId] = useState(() => localStorage.getItem(ACCOUNT_ID_KEY));
  const { data } = useQuery({ ...accountQuery, enabled: Boolean(existingAccountId) });
  const account = existingAccountId ? data : undefined;
  const saveProfile = useMutation({
    mutationFn: updateAccount,
    onSuccess: (account) => {
      queryClient.setQueryData(accountQuery.queryKey, account);
    },
  });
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
  const usageModeField = register("usageMode");
  const hasError = Boolean(formState.errors.profession);

  const handleContinue = handleSubmit((selection) => {
    if (selection.usageMode === "professional") {
      saveProfile.mutate({ profession: selection.profession });
    }
    onContinue();
  });

  return (
    <OnboardingScreen
      title={content.title}
      actions={<OnboardingActions form="onboarding-usage-selection" disabled={!usageMode} />}
    >
      <form id="onboarding-usage-selection" onSubmit={handleContinue} noValidate>
        <fieldset className="space-y-4">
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
              usageMode === "professional" && profession !== null && selectedCardClassName,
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
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger
                        ref={field.ref}
                        onBlur={field.onBlur}
                        className="w-full text-base data-[size=default]:h-12"
                        aria-label={content.professionPlaceholder}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={hasError ? "onboarding-profession-error" : undefined}
                      >
                        <SelectValue placeholder={content.professionPlaceholder} />
                      </SelectTrigger>
                      <SelectContent>
                        {professionValues.map((role) => (
                          <SelectItem
                            key={role}
                            value={role}
                            className="min-h-11 py-2 text-base leading-6"
                          >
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
              </div>
            )}
          </OnboardingCard>
        </fieldset>
      </form>
    </OnboardingScreen>
  );
}

import { useState } from "react";
import { accountProfileSchema, type AccountProfile } from "@helthtw/shared/accounts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { UserRound } from "lucide-react";
import { ListRowButton } from "@/components/patterns/list-row";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { accountContent as content } from "@/content/account";
import { accountQuery, useUpdateAccount } from "./account";
import { ProfessionSelect } from "./profession-select";

export function ProfileDrawer() {
  const [open, setOpen] = useState(false);
  const { data: account } = useQuery(accountQuery);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <ListRowButton icon={UserRound} title={content.profile.title} />
      </DrawerTrigger>
      <DrawerContent
        className="h-[90dvh] bg-background data-[vaul-drawer-direction=bottom]:max-h-[90dvh]"
        aria-describedby={undefined}
      >
        <DrawerHeader className="shrink-0 px-6 pt-6">
          <DrawerTitle className="text-left text-2xl font-semibold">
            {content.profile.title}
          </DrawerTitle>
        </DrawerHeader>
        {open && (
          <ProfileForm profession={account?.profession ?? null} onSaved={() => setOpen(false)} />
        )}
      </DrawerContent>
    </Drawer>
  );
}

function ProfileForm({
  profession,
  onSaved,
}: {
  profession: AccountProfile["profession"];
  onSaved: () => void;
}) {
  const saveProfile = useUpdateAccount();
  const form = useForm<AccountProfile>({
    resolver: zodResolver(accountProfileSchema),
    defaultValues: { profession },
    values: { profession },
    resetOptions: { keepDirtyValues: true },
  });
  const saveChanges = form.handleSubmit((profile) =>
    saveProfile.mutate(profile, { onSuccess: onSaved }),
  );

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={saveChanges}>
      <DrawerBody className="flex-1 px-6">
        <Controller
          name="profession"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="profile-profession">{content.profession.label}</FieldLabel>
              <ProfessionSelect
                id="profile-profession"
                ref={field.ref}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                disabled={saveProfile.isPending}
                aria-invalid={fieldState.invalid}
                aria-describedby={fieldState.invalid ? "profile-profession-error" : undefined}
              />
              {fieldState.error && (
                <FieldError id="profile-profession-error" errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
        {saveProfile.isError && (
          <p role="alert" className="text-sm text-destructive">
            {content.profile.saveError}
          </p>
        )}
      </DrawerBody>
      <DrawerFooter className="flex-row gap-3 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <DrawerClose asChild>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 flex-1 text-base"
            disabled={saveProfile.isPending}
          >
            {content.actions.cancel}
          </Button>
        </DrawerClose>
        <Button
          type="submit"
          className="min-h-12 flex-1 text-base"
          disabled={saveProfile.isPending || !form.formState.isDirty}
        >
          {saveProfile.isPending ? content.actions.saving : content.actions.save}
        </Button>
      </DrawerFooter>
    </form>
  );
}

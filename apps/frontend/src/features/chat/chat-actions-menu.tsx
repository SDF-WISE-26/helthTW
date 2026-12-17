import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { EllipsisIcon, Trash2Icon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { InputGroupButton } from "@/components/ui/input-group";

type ChatActionsMenuProps = {
  onDeleteHistory: () => Promise<void>;
  hasHistory: boolean;
  disabled?: boolean;
};

export function ChatActionsMenu({ onDeleteHistory, hasHistory, disabled }: ChatActionsMenuProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deletion = useMutation({
    mutationFn: onDeleteHistory,
    onSuccess: () => setConfirmOpen(false),
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <InputGroupButton
            size="icon-sm"
            variant="default"
            className="rounded-full"
            disabled={disabled}
            aria-label="Weitere Aktionen"
          >
            <EllipsisIcon />
          </InputGroupButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-auto">
          <DropdownMenuItem
            variant="destructive"
            disabled={!hasHistory}
            onSelect={() => {
              deletion.reset();
              setConfirmOpen(true);
            }}
          >
            <Trash2Icon />
            Chatverlauf löschen
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Chatverlauf löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle Nachrichten in diesem Chat werden endgültig gelöscht. Das kann nicht rückgängig
              gemacht werden. Deine anderen Chats bleiben.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deletion.isError && (
            <p className="text-sm text-destructive">
              Löschen hat nicht geklappt. Bitte versuche es erneut.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletion.isPending}
              onClick={(e) => {
                // keep the dialog open until the deletion is done
                e.preventDefault();
                deletion.mutate();
              }}
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

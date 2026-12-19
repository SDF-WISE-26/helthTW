import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ClipboardListIcon, EllipsisIcon, Trash2Icon } from "lucide-react";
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
import { ChatIncidentDrawer } from "./chat-incident-drawer";

type ChatActionsMenuProps = {
  onAttachIncident: (incidentId: number) => void;
  onDeleteHistory: () => Promise<void>;
  hasHistory: boolean;
  disabled?: boolean;
};

export function ChatActionsMenu({
  onAttachIncident,
  onDeleteHistory,
  hasHistory,
  disabled,
}: ChatActionsMenuProps) {
  const [incidentsOpen, setIncidentsOpen] = useState(false);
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
          <DropdownMenuItem onSelect={() => setIncidentsOpen(true)}>
            <ClipboardListIcon />
            Einsatz anhängen
          </DropdownMenuItem>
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

      <ChatIncidentDrawer
        open={incidentsOpen}
        onOpenChange={setIncidentsOpen}
        onSelect={onAttachIncident}
      />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Chatverlauf löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Alle Nachrichten werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.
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

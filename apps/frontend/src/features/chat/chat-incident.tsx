import { ClipboardListIcon, XIcon } from "lucide-react";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import { formatIncidentDate } from "@/features/incidents/incident-format";
import { useIncidents } from "@/features/incidents/incident-queries";

// The incident attached to a message, or with `onRemove` to the one being written.
export function ChatIncident({ id, onRemove }: { id: number; onRemove?: () => void }) {
  const { data } = useIncidents();
  const incident = data?.all.find((i) => i.id === id);
  let title = "Einsatz";
  if (incident) title = `Einsatz · ${formatIncidentDate(incident.date)}`;
  else if (data) title = "Gelöschter Einsatz";

  return (
    <Attachment size="xs">
      <AttachmentMedia>
        <ClipboardListIcon aria-hidden="true" />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{title}</AttachmentTitle>
      </AttachmentContent>
      {onRemove && (
        <AttachmentActions>
          <AttachmentAction
            type="button"
            size="icon-sm"
            aria-label="Einsatz entfernen"
            onClick={onRemove}
          >
            <XIcon aria-hidden="true" />
          </AttachmentAction>
        </AttachmentActions>
      )}
    </Attachment>
  );
}

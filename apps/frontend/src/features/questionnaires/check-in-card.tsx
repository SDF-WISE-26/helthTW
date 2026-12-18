import { useQuery } from "@tanstack/react-query";
import { StatusBanner } from "@/components/patterns/status-banner";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { ListRow, ListRowLink } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import { checkInText as text } from "@/content/questionnaires";
import { overview, type CheckIn } from "./overview";
import { previewQuery } from "./questionnaire-queries";

const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });
const preview = previewQuery(import.meta.env.VITE_CHECKIN_PREVIEW);

export function CheckInPreview({ incidentId }: { incidentId?: number }) {
  const query = useQuery(preview);
  if (!preview.enabled || query.isPending) return null;
  if (query.isError)
    return (
      <StatusBanner
        tone="reach"
        title={text.error}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {text.retry}
          </Button>
        }
      />
    );
  return <CheckInCard items={query.data} incidentId={incidentId} title={text.demo} />;
}

type Props = { items: readonly CheckIn[]; incidentId?: number; title?: string };
export function CheckInCard({ items, incidentId, title = text.title }: Props) {
  const [now, setNow] = useState(Date.now);
  const { rows, latest } = overview(items, now, incidentId);
  const next = rows.find((row) => row.status === "open")?.item.dueAt;
  useEffect(() => {
    if (next === undefined) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(next - Date.now(), 2147483647),
    );
    return () => window.clearTimeout(timer);
  }, [next, now]);
  return (
    <SectionCard title={title} empty={text.empty}>
      {rows.map(({ item, status }) =>
        status === "due" ? (
          <ListRowLink
            key={item.scheduledId}
            title={text.due}
            description={date.format(item.dueAt)}
            to="/questionnaires/$questionnaireId"
            params={{ questionnaireId: item.questionnaireId }}
            search={{ scheduledId: item.scheduledId }}
          />
        ) : (
          <ListRow
            key={item.scheduledId}
            title={text[status]}
            description={date.format(item.response?.createdAt ?? item.dueAt)}
            muted={status === "completed"}
          />
        ),
      )}
      {incidentId === undefined && latest && (
        <ListRow
          key="latest"
          title={text.latest(latest.score)}
          description={date.format(latest.createdAt)}
        />
      )}
    </SectionCard>
  );
}

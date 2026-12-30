import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { wellbeingContent } from "@/content/wellbeing";
import { useView, views, type View } from "./wellbeing-query";

const content = wellbeingContent.example;

// Shows examples while sources are placeholders, and says when the page is not about the person.
export function ViewSelect() {
  const [view, setView] = useView();

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-dashed py-2 pr-2 pl-4">
      <span className="text-sm font-medium">
        {view === "own" ? content.ownLabel : content.label}
      </span>
      <Select value={view} onValueChange={(value) => setView(value as View)}>
        <SelectTrigger aria-label={content.select}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {views.map((id) => (
            <SelectItem key={id} value={id} className="min-h-11 text-base">
              {content.options[id]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

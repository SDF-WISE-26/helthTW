import { useQuery } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { ListRow } from "@/components/patterns/list-row";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { wellbeingContent } from "@/content/wellbeing";
import { accountQuery } from "@/features/account/account";
import { suggestedContact } from "./suggested-contact";

// One contact with a call button, chosen by the profession in the profile.
export function CallContact() {
  const { data: account } = useQuery(accountQuery);
  const contact = suggestedContact(account?.profession);
  const phone = contact?.channels.find((channel) => channel.type === "phone");
  if (!contact || !phone) return null;

  return (
    <SectionCard
      footer={
        <div className="px-4 pb-4">
          <Button asChild size="lg" className="w-full">
            <a href={`tel:${phone.value}`}>
              <Phone aria-hidden="true" data-icon="inline-start" />
              {wellbeingContent.call}
            </a>
          </Button>
        </div>
      }
    >
      <ListRow
        title={contact.name}
        description={contact.audience && `Für ${contact.audience}`}
        meta={contact.availability ?? phone.availability}
      />
    </SectionCard>
  );
}

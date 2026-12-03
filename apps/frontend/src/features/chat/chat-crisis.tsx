import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import { emergencyContent } from "@/content/emergency";
import { EmergencyScreen } from "@/features/emergency/emergency-screen";

export function ChatCrisis({ autoOpen }: { autoOpen: boolean }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-2xl bg-destructive/10 w-4/5 p-4 text-foreground"
    >
      <p className="text-base font-medium">{emergencyContent.chatNotice.title}</p>
      <p className="text-sm">{emergencyContent.chatNotice.text}</p>
      <Drawer defaultOpen={autoOpen}>
        <DrawerTrigger asChild>
          <Button
            size="lg"
            className="self-start bg-destructive font-semibold text-white hover:bg-destructive/90"
          >
            {emergencyContent.chatNotice.button}
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <div className="min-h-0 overflow-y-auto px-4 pb-6">
            <EmergencyScreen />
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

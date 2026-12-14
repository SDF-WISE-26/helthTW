import { Smartphone } from "lucide-react";
import { ListRowButton } from "@/components/patterns/list-row";
import type { ReactElement } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { installContent as content } from "@/content/install";
import { InstallGuide } from "./install-guide";

export function InstallDrawer({ children }: { children?: ReactElement }) {
  const [open, setOpen] = useState(false);

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        {children ?? <ListRowButton icon={Smartphone} title={content.actions.openGuide} />}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="px-5 text-left">
          <DrawerTitle>{content.title}</DrawerTitle>
          <DrawerDescription>{content.description}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>{open && <InstallGuide />}</DrawerBody>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button type="button" variant="outline">
              {content.actions.close}
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

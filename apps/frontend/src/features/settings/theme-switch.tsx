import { Moon } from "lucide-react";
import { useState } from "react";
import { ListRowSwitch } from "@/components/patterns/list-row";
import { getTheme, setTheme } from "./theme";

export function ThemeSwitch() {
  const [dark, setDark] = useState(() => getTheme() === "dark");

  function toggle(checked: boolean) {
    setTheme(checked ? "dark" : "light");
    setDark(checked);
  }

  return (
    <ListRowSwitch icon={Moon} title="Dunkles Design" checked={dark} onCheckedChange={toggle} />
  );
}

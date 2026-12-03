import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { ListRowButton } from "@/components/patterns/list-row";
import { getTheme, setTheme } from "./theme";

export function ThemeSwitch() {
  const [dark, setDark] = useState(() => getTheme() === "dark");

  function toggle() {
    setTheme(dark ? "light" : "dark");
    setDark(!dark);
  }

  return (
    <ListRowButton
      role="switch"
      aria-checked={dark}
      icon={dark ? Moon : Sun}
      // The name stays "Dunkles Design", aria-checked says whether it is on.
      title="Dunkles Design"
      trailing={null}
      onClick={toggle}
    />
  );
}

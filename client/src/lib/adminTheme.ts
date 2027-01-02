/** Light or dark for the admin area only. Every other page keeps its own look. */
import { useLayoutEffect, useState } from "react";

const KEY = "hexa-admin-theme";

export function useAdminTheme() {
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "dark";
    } catch {
      return false;
    }
  });
  // On the root, so menus and dialogs drawn outside the page follow it. Taken off on leaving.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    return () => root.classList.remove("dark");
  }, [dark]);
  const toggle = () => {
    try {
      localStorage.setItem(KEY, dark ? "light" : "dark");
    } catch {
      // Without storage it still changes for this visit.
    }
    setDark(!dark);
  };
  return { dark, toggle };
}

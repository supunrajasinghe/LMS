"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { THEME_KEY, type Theme } from "@/lib/theme";

const media = () => window.matchMedia("(prefers-color-scheme: dark)");

/** Watches the .dark class on <html> (set by THEME_SCRIPT or setTheme). */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

const read = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

/** The theme on screen, and a setter that remembers the choice (D-37). */
export function useTheme(): { theme: Theme; setTheme: (t: Theme) => void } {
  // The server cannot know: it renders light and the client corrects after hydration.
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);

  // With no stored choice, follow the device when its setting changes.
  useEffect(() => {
    const mq = media();
    const onChange = () => {
      if (!localStorage.getItem(THEME_KEY)) document.documentElement.classList.toggle("dark", mq.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {
      // private mode: still switch for this page
    }
    document.documentElement.classList.toggle("dark", t === "dark");
  }, []);

  return { theme, setTheme };
}

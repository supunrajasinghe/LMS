/**
 * Light / dark (plan 0001 D-37). The choice lives in localStorage; with none
 * stored the page follows the device. THEME_SCRIPT runs in <head> before the
 * first paint so a dark page never flashes white. No cookie: the root layout
 * stays static-friendly.
 */
export const THEME_KEY = "lms_theme";
export type Theme = "light" | "dark";

export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

/** Browser bar colours: the light header blue, the dark page navy. */
export const THEME_COLORS = { light: "#2b3f9e", dark: "#111827" } as const;

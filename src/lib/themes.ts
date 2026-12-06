/** App-wide colour themes (the website itself, not the printed frames). */
export const APP_THEMES = [
  { id: "light", name: "Light", note: "Clean and bright" },
  { id: "dark", name: "Dark", note: "Easy on the eyes at night" },
  { id: "mist", name: "Mist", note: "Soft grey-blue" },
  { id: "contrast", name: "High contrast", note: "Black and white, extra clear" },
] as const;

export type AppThemeId = (typeof APP_THEMES)[number]["id"];

export const SYSTEM_THEME = { id: "system", name: "System", note: "Matches your device" } as const;
export const THEME_CHOICES = [SYSTEM_THEME, ...APP_THEMES] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number]["id"];

export const THEME_STORAGE_KEY = "sbs-theme";

export function isAppTheme(value: unknown): value is AppThemeId {
  return typeof value === "string" && APP_THEMES.some((t) => t.id === value);
}

export const systemTheme = (): AppThemeId => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

/**
 * Runs before React hydrates so the page never flashes the wrong colours.
 * Without a saved choice it follows the device, and keeps following it if the device switches.
 */
export const themeBootScript = `(function(){try{var k="${THEME_STORAGE_KEY}",ok=${JSON.stringify(
  APP_THEMES.map((t) => t.id),
)},m=window.matchMedia("(prefers-color-scheme: dark)"),d=document.documentElement;function set(){var t=localStorage.getItem(k);d.dataset.theme=ok.indexOf(t)<0?(m.matches?"dark":"light"):t}set();m.addEventListener("change",set)}catch(e){}})();`;

/** App-wide colour themes (the website itself, not the printed frames). */
export const APP_THEMES = [
  { id: "light", name: "Light", note: "Clean and bright" },
  { id: "dark", name: "Dark", note: "Easy on the eyes at night" },
  { id: "mist", name: "Mist", note: "Soft grey-blue" },
  { id: "contrast", name: "High contrast", note: "Black and white, extra clear" },
] as const;

export type AppThemeId = (typeof APP_THEMES)[number]["id"];

export const THEME_STORAGE_KEY = "sbs-theme";
export const DEFAULT_THEME: AppThemeId = "light";

export function isAppTheme(value: unknown): value is AppThemeId {
  return typeof value === "string" && APP_THEMES.some((t) => t.id === value);
}

/**
 * Runs before React hydrates so the page never flashes the wrong colours.
 * Kept tiny and dependency-free because it is inlined into the HTML.
 */
export const themeBootScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var ok=${JSON.stringify(
  APP_THEMES.map((t) => t.id),
)};if(ok.indexOf(t)<0){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"${DEFAULT_THEME}"}document.documentElement.dataset.theme=t}catch(e){}})();`;

"use client";

import { useEffect, useRef, useState } from "react";
import { storage } from "@/lib/client/storage";
import { isAppTheme, systemTheme, THEME_CHOICES, THEME_STORAGE_KEY, type ThemeChoice } from "@/lib/themes";

const SWATCHES: Record<ThemeChoice, [string, string]> = {
  system: ["#ffffff", "#141414"],
  light: ["#ffffff", "#1c1c1c"],
  dark: ["#141414", "#ededed"],
  mist: ["#eef1f4", "#2f4a63"],
  contrast: ["#ffffff", "#000000"],
};

function applyTheme(id: ThemeChoice) {
  if (id === "system") {
    storage.remove(THEME_STORAGE_KEY);
    document.documentElement.dataset.theme = systemTheme();
  } else {
    storage.write(THEME_STORAGE_KEY, id);
    document.documentElement.dataset.theme = id;
  }
}

/** The colour theme choices, used in the header menu and the phone account sheet. */
export function ThemeOptions({ name = "app-theme" }: { name?: string }) {
  const [theme, setTheme] = useState<ThemeChoice | null>(null);

  useEffect(() => {
    const saved = storage.read(THEME_STORAGE_KEY);
    // Syncing with the choice saved in this browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(isAppTheme(saved) ? saved : "system");
  }, []);

  function choose(id: ThemeChoice) {
    setTheme(id);
    applyTheme(id);
  }

  return (
    <fieldset className="theme-options">
      <legend>Colour theme</legend>
      {THEME_CHOICES.map((t) => (
        <label key={t.id} className="theme-option">
          <input type="radio" name={name} value={t.id} checked={theme === t.id} onChange={() => choose(t.id)} className="visually-hidden" />
          <span className="swatch" aria-hidden="true" style={{ background: `linear-gradient(135deg, ${SWATCHES[t.id][0]} 50%, ${SWATCHES[t.id][1]} 50%)` }} />
          <span>
            {t.name}
            <small>{t.note}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function ThemeSwitcher() {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = detailsRef.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && el.open) {
        el.open = false;
        el.querySelector("summary")?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (el.open && !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <details className="theme-switch" ref={detailsRef}>
      <summary aria-label="Change colour theme" title="Change colour theme">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1.5-2-1.5-3.5S13.6 13 15 13h2a4 4 0 0 0 4-4c0-3.3-4-6-9-6Z" />
          <circle cx="7.5" cy="11" r="1.2" fill="currentColor" />
          <circle cx="10" cy="7" r="1.2" fill="currentColor" />
          <circle cx="15" cy="7.5" r="1.2" fill="currentColor" />
        </svg>
      </summary>
      <div className="theme-panel glass">
        <ThemeOptions />
      </div>
    </details>
  );
}

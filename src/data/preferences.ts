import * as z from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LANGUAGES, directionOf, i18n } from '@/i18n';

export const THEMES = ['system', 'dark', 'light'] as const;
export const SPEEDS = ['slow', 'normal', 'fast', 'instant'] as const;
export type Speed = (typeof SPEEDS)[number];

const preferencesSchema = z.object({
  theme: z.enum(THEMES).catch('dark'),
  language: z.enum(LANGUAGES).catch('en'),
  snapToGrid: z.boolean().catch(true),
  showMinimap: z.boolean().catch(true),
  speed: z.enum(SPEEDS).catch('normal'),
});
export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = preferencesSchema.parse({});

/** Also read by the inline script in index.html, before the first paint. */
const STORAGE_KEY = 'flowcraft.preferences';

/** localStorage, not IndexedDB: it is synchronous, so the first render already has the values. */
export const usePreferences = create<Preferences>()(
  persist(() => DEFAULT_PREFERENCES, {
    name: STORAGE_KEY,
    // `.catch` in the schema repairs single bad values instead of discarding everything.
    merge: (stored) => preferencesSchema.parse(stored ?? {}),
  }),
);

export const setPreferences = (changes: Partial<Preferences>) => usePreferences.setState(changes);

/** Mirrors the preferences onto <html>. Everything else follows from CSS and i18next. */
export function applyPreferences() {
  const systemIsLight = window.matchMedia('(prefers-color-scheme: light)');

  const apply = ({ theme, language }: Preferences) => {
    const root = document.documentElement;
    root.dataset.theme = theme === 'system' ? (systemIsLight.matches ? 'light' : 'dark') : theme;
    root.lang = language;
    root.dir = directionOf(language);
    if (i18n.language !== language) void i18n.changeLanguage(language);
  };

  apply(usePreferences.getState());
  usePreferences.subscribe(apply);
  systemIsLight.addEventListener('change', () => apply(usePreferences.getState()));
}

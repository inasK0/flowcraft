import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { ar } from './ar';
import { en } from './en';

export const LANGUAGES = ['en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', ar: 'العربية' };

/** ar-SY gives Levantine month names (كانون الأول) and Arabic-Indic digits. */
export const LOCALES: Record<Language, string> = { en: 'en-US', ar: 'ar-SY-u-nu-arab' };

export const directionOf = (language: Language): 'ltr' | 'rtl' =>
  language === 'ar' ? 'rtl' : 'ltr';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}

export const i18n = i18next.createInstance();

void i18n.use(initReactI18next).init({
  lng: 'en',
  fallbackLng: 'en',
  resources: { en: { translation: en }, ar: { translation: ar } },
  // React escapes text already. Escaping twice would show &quot; to the user.
  interpolation: { escapeValue: false },
});

i18n.services.formatter?.add('number', (value: number, language) =>
  new Intl.NumberFormat(LOCALES[language as Language]).format(value),
);

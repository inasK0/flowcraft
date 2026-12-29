import { Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_PREFERENCES,
  SPEEDS,
  THEMES,
  setPreferences,
  usePreferences,
} from '@/data/preferences';
import { LANGUAGES, LANGUAGE_NAMES } from '@/i18n';
import { useTitle } from '@/lib/useTitle';
import { Button } from '@/ui/button';
import { PageHeader } from '@/ui/display';
import { Segmented } from '@/ui/segmented';
import { SwitchRow } from '@/ui/switch';
import { toast } from '@/ui/toast';

const THEME_ICON = { system: Monitor, dark: Moon, light: Sun };

export function SettingsPage() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  useTitle(t('settings.title'));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-4 sm:p-8">
      <PageHeader title={t('settings.title')} />

      <Section title={t('settings.appearance')}>
        <Row label={t('settings.theme')}>
          <Segmented
            label={t('settings.theme')}
            value={preferences.theme}
            options={THEMES.map((value) => ({
              value,
              label: t(`settings.themes.${value}`),
              icon: THEME_ICON[value],
            }))}
            onChange={(theme) => setPreferences({ theme })}
          />
        </Row>
        <Row label={t('settings.language')} hint={t('settings.languageHint')}>
          <Segmented
            label={t('settings.language')}
            value={preferences.language}
            options={LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAMES[value] }))}
            onChange={(language) => setPreferences({ language })}
          />
        </Row>
      </Section>

      <Section title={t('settings.editor')}>
        <SwitchRow
          label={t('settings.snapToGrid')}
          hint={t('settings.snapToGridHint')}
          checked={preferences.snapToGrid}
          onChange={(snapToGrid) => setPreferences({ snapToGrid })}
        />
        <SwitchRow
          label={t('settings.showMinimap')}
          hint={t('settings.showMinimapHint')}
          checked={preferences.showMinimap}
          onChange={(showMinimap) => setPreferences({ showMinimap })}
        />
        <Row label={t('settings.speed')} hint={t('settings.speedHint')}>
          <Segmented
            label={t('settings.speed')}
            value={preferences.speed}
            options={SPEEDS.map((value) => ({ value, label: t(`speed.${value}`) }))}
            onChange={(speed) => setPreferences({ speed })}
          />
        </Row>
      </Section>

      <Section title={t('settings.data')}>
        <p className="text-muted">{t('settings.dataHint')}</p>
      </Section>

      <Button
        icon={RotateCcw}
        className="self-start"
        onClick={() => {
          // The language is not a mistake to be undone, so it survives the reset.
          setPreferences({ ...DEFAULT_PREFERENCES, language: preferences.language });
          toast(t('settings.resetDone'));
        }}
      >
        {t('settings.reset')}
      </Button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface px-4 *:py-3.5">
        {children}
      </div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div>
        <div className="font-medium">{label}</div>
        {hint && <p className="text-xs text-faint">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

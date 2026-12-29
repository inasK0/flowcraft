import clsx from 'clsx';
import { CircleAlert, CircleCheck, Dot, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { CHANNELS, DelayUnit, SourceHandle } from '@/domain/workflow';
import { DELAY_UNIT_MS } from '@/domain/workflow';
import type { ExecutionEvent } from '@/engine/types';
import { useFormatters } from '@/i18n/format';
import { KindIcon } from '../workflows/KindIcon';

const LEVEL = {
  info: { icon: Dot, color: 'text-faint' },
  success: { icon: CircleCheck, color: 'text-success' },
  warning: { icon: TriangleAlert, color: 'text-warning' },
  error: { icon: CircleAlert, color: 'text-danger' },
} as const;

/** Events are stored as codes, so an old log is readable in whichever language is active now. */
function useEventText() {
  const { t } = useTranslation();
  const format = useFormatters();
  return ({ code, failure, params = {} }: ExecutionEvent): string => {
    const text = Object.fromEntries(
      Object.entries(params).map(([key, value]) => [key, String(value)]),
    );
    const values = {
      method: text.method ?? '',
      url: text.url ?? '',
      path: text.path ?? '',
      recipient: text.recipient ?? '',
      result: text.result ?? '',
      branch: params.branch ? t(`handles.${params.branch as SourceHandle}`) : '',
      channel: params.channel ? t(`channels.${params.channel as (typeof CHANNELS)[number]}`) : '',
      duration: params.unit
        ? format.duration(Number(params.amount) * DELAY_UNIT_MS[params.unit as DelayUnit], 'long')
        : '',
    };
    const main = t(`events.${code}`, values);
    return failure ? `${main}: ${t(`failures.${failure}`, values)}` : main;
  };
}

type RunLogProps = {
  events: readonly ExecutionEvent[];
  isRunning?: boolean;
  onSelectNode?: (nodeId: string) => void;
};

export function RunLog({ events, isRunning = false, onSelectNode }: RunLogProps) {
  const { t } = useTranslation();
  const format = useFormatters();
  const eventText = useEventText();
  const showTime = events.some((event) => event.at > 0);
  const end = useRef<HTMLDivElement>(null);

  // "Started" says something only while the node is still busy. Afterwards its result is enough.
  const visible = events.filter(
    (event, index) => event.code !== 'NODE_STARTED' || (isRunning && index === events.length - 1),
  );

  useEffect(() => {
    if (isRunning) end.current?.scrollIntoView({ block: 'nearest' });
  }, [events.length, isRunning]);

  return (
    <div role="log" aria-label={t('panel.log')}>
      <ol className="flex flex-col">
        {visible.map((event) => {
          const { icon: Icon, color } = LEVEL[event.level];
          return (
            <li
              key={event.seq}
              className={clsx(
                'grid items-start gap-x-2.5 border-b border-line px-4 py-1.5 last:border-b-0',
                showTime ? 'grid-cols-[5.5rem_1rem_1fr]' : 'grid-cols-[1rem_1fr]',
              )}
            >
              {showTime && (
                <span
                  className="pt-0.5 text-xs text-faint tabular-nums"
                  title={t('panel.virtualTime')}
                >
                  {event.at === 0 ? '—' : `+${format.duration(event.at)}`}
                </span>
              )}
              <Icon size={15} aria-hidden className={clsx('mt-0.75', color)} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2">
                  {event.nodeKind && event.nodeId && (
                    <button
                      type="button"
                      disabled={!onSelectNode}
                      onClick={() => onSelectNode?.(event.nodeId!)}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-sm font-medium enabled:hover:underline"
                    >
                      <KindIcon kind={event.nodeKind} size="sm" />
                      <span className="truncate">
                        {event.nodeName || t(`nodes.${event.nodeKind}.name`)}
                      </span>
                    </button>
                  )}
                  <span
                    dir="auto"
                    className={clsx(
                      'min-w-0 break-words',
                      event.level === 'error' ? 'text-danger' : 'text-muted',
                    )}
                  >
                    {eventText(event)}
                  </span>
                </div>
                {event.detail !== undefined && (
                  <details className="text-xs">
                    <summary className="w-fit cursor-pointer text-faint hover:text-text">
                      {t('panel.details')}
                    </summary>
                    <pre
                      dir="ltr"
                      className="mt-1 max-h-60 overflow-auto rounded-md border border-line bg-canvas p-2.5 text-left font-mono text-2xs"
                    >
                      {JSON.stringify(event.detail, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={end} className="h-px" />
    </div>
  );
}

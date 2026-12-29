import clsx from 'clsx';
import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  ScrollText,
  TriangleAlert,
} from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { useFormatters } from '@/i18n/format';
import { IconButton } from '@/ui/button';
import { StatusBadge } from '@/ui/display';
import { RunLog } from '../simulation/RunLog';
import { useRun } from '../simulation/runStore';
import { KindIcon } from '../workflows/KindIcon';
import { useEditor } from './editorContext';
import { useFieldLabel, useIssueText } from './useIssueText';

export type PanelTab = 'problems' | 'log';

type ResultsPanelProps = {
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onReveal: (nodeId: string) => void;
};

const tabClass =
  'flex h-9 items-center gap-1.5 border-b-2 border-transparent px-1 text-xs font-medium text-muted ' +
  'hover:text-text data-[state=active]:border-accent-strong data-[state=active]:text-text';

export function ResultsPanel({
  tab,
  onTabChange,
  isOpen,
  onOpenChange,
  onReveal,
}: ResultsPanelProps) {
  const { t } = useTranslation();
  const format = useFormatters();
  const issues = useEditor((state) => state.issues);
  const run = useRun((state) => state.run);
  const errors = issues.filter((issue) => issue.severity === 'error').length;

  return (
    <Tabs.Root
      value={tab}
      onValueChange={(next) => {
        onTabChange(next as PanelTab);
        onOpenChange(true);
      }}
      className="flex min-h-0 shrink-0 flex-col border-t border-line bg-surface"
    >
      <div className="flex items-center gap-4 px-4">
        <Tabs.List aria-label={t('panel.label')} className="flex gap-4">
          <Tabs.Trigger value="problems" className={tabClass} onClick={() => onOpenChange(true)}>
            {t('panel.problems')}
            {issues.length > 0 && (
              <span
                className={clsx(
                  'rounded-sm px-1.5 text-2xs tabular-nums',
                  errors > 0 ? 'bg-danger-fill text-on-danger' : 'bg-hover text-warning',
                )}
              >
                {format.number(issues.length)}
              </span>
            )}
          </Tabs.Trigger>
          <Tabs.Trigger value="log" className={tabClass} onClick={() => onOpenChange(true)}>
            {t('panel.log')}
          </Tabs.Trigger>
        </Tabs.List>
        <div role="status" className="ms-auto flex items-center gap-3">
          {run && (
            <>
              <span className="text-xs text-faint tabular-nums max-sm:hidden">
                {t('panel.virtualTime')}: {format.duration(run.clock)}
              </span>
              <StatusBadge status={run.status} />
            </>
          )}
        </div>
        <IconButton
          icon={isOpen ? ChevronDown : ChevronUp}
          label={t(isOpen ? 'panel.collapse' : 'panel.expand')}
          tooltipSide="top"
          aria-expanded={isOpen}
          onClick={() => onOpenChange(!isOpen)}
          className="-me-2"
        />
      </div>

      {/* Hidden instead of removed: the tabs refer to this content by id even while it is closed. */}
      <div
        hidden={!isOpen}
        className="h-[clamp(9rem,26dvh,17rem)] overflow-y-auto border-t border-line"
      >
        <Tabs.Content value="problems">
          <Problems onReveal={onReveal} />
        </Tabs.Content>
        <Tabs.Content value="log">
          {run ? (
            <RunLog
              events={run.events}
              isRunning={run.status === 'running'}
              onSelectNode={onReveal}
            />
          ) : (
            <Hint icon={ScrollText}>{t('panel.noLog')}</Hint>
          )}
        </Tabs.Content>
      </div>
    </Tabs.Root>
  );
}

function Problems({ onReveal }: { onReveal: (nodeId: string) => void }) {
  const { t } = useTranslation();
  const issues = useEditor((state) => state.issues);
  const nodes = useEditor((state) => state.nodes);
  const issueText = useIssueText();
  const fieldLabel = useFieldLabel();

  if (issues.length === 0) return <Hint icon={CircleCheck}>{t('panel.noProblems')}</Hint>;
  const sorted = [...issues].sort((a, b) => a.severity.localeCompare(b.severity));
  return (
    <ul>
      {sorted.map((issue) => {
        const node = nodes.find((item) => item.id === issue.nodeId);
        const Icon = issue.severity === 'error' ? CircleAlert : TriangleAlert;
        const content = (
          <>
            <Icon
              size={15}
              aria-hidden
              className={clsx(
                'mt-0.75 shrink-0',
                issue.severity === 'error' ? 'text-danger' : 'text-warning',
              )}
            />
            {node && (
              <span className="inline-flex shrink-0 items-center gap-1.5 font-medium">
                <KindIcon kind={node.type} size="sm" />
                {node.data.name || t(`nodes.${node.type}.name`)}
              </span>
            )}
            <span className="text-muted">
              {issue.field && <span className="text-text">{fieldLabel(issue.field)}: </span>}
              {issueText(issue)}
            </span>
          </>
        );
        const className =
          'flex w-full flex-wrap items-start gap-x-2.5 border-b border-line px-4 py-1.5 text-start';
        return (
          <li
            key={`${issue.code}-${issue.nodeId}-${issue.field}-${issue.params?.branch ?? issue.params?.path}`}
          >
            {node ? (
              <button
                type="button"
                onClick={() => onReveal(node.id)}
                className={clsx(className, 'hover:bg-hover')}
              >
                {content}
              </button>
            ) : (
              <div className={className}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Hint({ icon: Icon, children }: { icon: typeof CircleCheck; children: string }) {
  return (
    <p className="flex items-center gap-2 px-4 py-4 text-muted">
      <Icon size={16} aria-hidden className="text-faint" />
      {children}
    </p>
  );
}

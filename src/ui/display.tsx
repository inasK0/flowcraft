import clsx from 'clsx';
import {
  CircleCheck,
  CircleSlash,
  CircleX,
  LoaderCircle,
  SkipForward,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd
      dir="ltr"
      className="rounded-sm border border-line bg-canvas px-1.5 py-px font-mono text-2xs text-muted"
    >
      {children}
    </kbd>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-sm border border-line px-1.5 py-px text-2xs font-medium text-muted">
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-xl font-semibold tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
  className?: string;
};

export function EmptyState({ icon: Icon, title, body, children, className }: EmptyStateProps) {
  return (
    <div className={clsx('flex flex-col items-center gap-1 px-6 py-14 text-center', className)}>
      <Icon size={22} aria-hidden className="mb-2 text-faint" />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-sm text-muted">{body}</p>
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-lg bg-surface', className)} />;
}

export type Status = 'running' | 'succeeded' | 'failed' | 'stopped' | 'skipped';

export const STATUS_STYLE: Record<Status, { icon: LucideIcon; text: string }> = {
  running: { icon: LoaderCircle, text: 'text-accent-strong' },
  succeeded: { icon: CircleCheck, text: 'text-success' },
  failed: { icon: CircleX, text: 'text-danger' },
  stopped: { icon: CircleSlash, text: 'text-warning' },
  skipped: { icon: SkipForward, text: 'text-faint' },
};

/** Always an icon and a word: a status must never depend on colour alone. */
export function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation();
  const { icon: Icon, text } = STATUS_STYLE[status];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 align-middle text-xs font-medium whitespace-nowrap',
        text,
      )}
    >
      <Icon
        size={14}
        aria-hidden
        className={clsx(status === 'running' && 'animate-spin', status === 'skipped' && 'flip-rtl')}
      />
      {t(`runStatus.${status}`)}
    </span>
  );
}

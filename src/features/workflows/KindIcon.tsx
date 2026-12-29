import clsx from 'clsx';
import type { NodeKind } from '@/domain/workflow';
import { KIND_STYLE } from './nodeKinds';

export function KindIcon({ kind, size = 'md' }: { kind: NodeKind; size?: 'sm' | 'md' }) {
  const { icon: Icon, color } = KIND_STYLE[kind];
  return (
    <span
      aria-hidden
      style={{ color, backgroundColor: `color-mix(in oklab, ${color} 14%, transparent)` }}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center',
        size === 'md' ? 'size-8 rounded-md' : 'size-6 rounded-sm',
      )}
    >
      <Icon size={size === 'md' ? 17 : 14} />
    </span>
  );
}

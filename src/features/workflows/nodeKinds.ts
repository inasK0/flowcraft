import { Bell, Braces, Flag, GitBranch, Play, Timer, Zap, type LucideIcon } from 'lucide-react';
import type { NodeKind } from '@/domain/workflow';

export const KIND_STYLE: Record<NodeKind, { icon: LucideIcon; color: string }> = {
  start: { icon: Play, color: 'var(--kind-start)' },
  action: { icon: Zap, color: 'var(--kind-action)' },
  condition: { icon: GitBranch, color: 'var(--kind-condition)' },
  notification: { icon: Bell, color: 'var(--kind-notification)' },
  delay: { icon: Timer, color: 'var(--kind-delay)' },
  data: { icon: Braces, color: 'var(--kind-data)' },
  end: { icon: Flag, color: 'var(--kind-end)' },
};

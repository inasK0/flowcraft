import { DropdownMenu } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import type { ConnectionRequest } from '@/domain/graph';
import { NODE_KINDS, type NodeKind } from '@/domain/workflow';
import { KindIcon } from '../workflows/KindIcon';
import type { Position } from './editorStore';

export type AddNodeRequest = {
  screen: Position;
  at: Position;
  from: Omit<ConnectionRequest, 'target'>;
};

type AddNodeMenuProps = {
  request: AddNodeRequest | null;
  onClose: () => void;
  onPick: (kind: NodeKind, request: AddNodeRequest) => void;
};

/** Opens where a connection was dropped and offers the nodes that can come next. */
export function AddNodeMenu({ request, onClose, onPick }: AddNodeMenuProps) {
  const { t } = useTranslation();
  if (!request) return null;
  return (
    <DropdownMenu.Root open onOpenChange={(open) => !open && onClose()} modal={false}>
      <DropdownMenu.Trigger asChild>
        <span
          aria-hidden
          className="fixed size-0"
          style={{ left: request.screen.x, top: request.screen.y }}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          aria-label={t('editor.addNode')}
          collisionPadding={8}
          className="z-60 min-w-48 animate-overlay rounded-md border border-line bg-raised p-1 shadow-overlay"
        >
          <DropdownMenu.Label className="px-2 py-1 text-2xs font-medium text-faint">
            {t('editor.addNode')}
          </DropdownMenu.Label>
          {NODE_KINDS.filter((kind) => kind !== 'start').map((kind) => (
            <DropdownMenu.Item
              key={kind}
              onSelect={() => onPick(kind, request)}
              className="flex h-9 items-center gap-2.5 rounded-sm px-1.5 text-sm outline-none select-none data-highlighted:bg-hover"
            >
              <KindIcon kind={kind} size="sm" />
              {t(`nodes.${kind}.name`)}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

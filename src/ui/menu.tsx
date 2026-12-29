import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import { ContextMenu, DropdownMenu } from 'radix-ui';
import { Fragment, type ReactNode } from 'react';

export type MenuItem = {
  label: string;
  icon?: LucideIcon;
  shortcut?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

/** Groups of items, separated by a line. */
export type MenuGroups = MenuItem[][];

const contentClass =
  'z-60 min-w-48 rounded-md border border-line bg-raised p-1 shadow-overlay data-[state=open]:animate-overlay';

const itemClass = (danger = false) =>
  clsx(
    'flex h-8 items-center gap-2 rounded-sm px-2 text-sm outline-none select-none',
    'data-disabled:opacity-45 data-highlighted:bg-hover',
    danger ? 'text-danger' : 'text-text',
  );

/** The dropdown and the context menu differ in how they open, not in what they contain. */
function MenuContent({ groups, kind }: { groups: MenuGroups; kind: 'dropdown' | 'context' }) {
  const { Item, Separator } = kind === 'dropdown' ? DropdownMenu : ContextMenu;
  return groups
    .filter((group) => group.length > 0)
    .map((group, index) => (
      <Fragment key={index}>
        {index > 0 && <Separator className="my-1 h-px bg-line" />}
        {group.map(({ label, icon: Icon, shortcut, danger, disabled, onSelect }) => (
          <Item
            key={label}
            disabled={disabled ?? false}
            onSelect={onSelect}
            className={itemClass(danger)}
          >
            {Icon && <Icon size={15} aria-hidden className={danger ? '' : 'text-muted'} />}
            <span className="flex-1">{label}</span>
            {shortcut}
          </Item>
        ))}
      </Fragment>
    ));
}

export function Menu({ trigger, groups }: { trigger: ReactNode; groups: MenuGroups }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className={contentClass}
        >
          <MenuContent groups={groups} kind="dropdown" />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function ContextMenuArea({ groups, children }: { groups: MenuGroups; children: ReactNode }) {
  return (
    <ContextMenu.Root modal={false}>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content collisionPadding={8} className={contentClass}>
          <MenuContent groups={groups} kind="context" />
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

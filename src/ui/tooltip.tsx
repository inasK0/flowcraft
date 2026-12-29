import { Tooltip as Primitive } from 'radix-ui';
import type { ReactNode } from 'react';

export const TooltipProvider = Primitive.Provider;

type TooltipProps = {
  label: ReactNode;
  shortcut?: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactNode;
};

export function Tooltip({ label, shortcut, side = 'bottom', children }: TooltipProps) {
  return (
    <Primitive.Root>
      <Primitive.Trigger asChild>{children}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="z-60 flex max-w-64 items-center gap-2 rounded-md border border-line bg-raised px-2 py-1 text-xs text-text shadow-overlay data-[state=delayed-open]:animate-overlay"
        >
          {label}
          {shortcut}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

import clsx from 'clsx';
import { Check, ChevronDown } from 'lucide-react';
import { Select as Primitive } from 'radix-ui';

type SelectProps<T extends string> = {
  id?: string;
  value: T | undefined;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
};

export function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder,
  disabled,
  className,
  ...aria
}: SelectProps<T>) {
  return (
    <Primitive.Root
      value={value ?? ''}
      onValueChange={(next) => onChange(next as T)}
      disabled={disabled ?? false}
    >
      <Primitive.Trigger
        {...aria}
        className={clsx(
          'flex h-9 w-full min-w-0 items-center justify-between gap-2 rounded-md border bg-canvas px-2.5 text-start text-sm text-text transition-colors duration-120 hover:border-line-strong disabled:opacity-50 data-placeholder:text-faint',
          aria['aria-invalid'] ? 'border-danger' : 'border-line',
          className,
        )}
      >
        <span className="truncate">
          <Primitive.Value placeholder={placeholder} />
        </span>
        <Primitive.Icon asChild>
          <ChevronDown size={14} aria-hidden className="shrink-0 text-faint" />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          position="popper"
          sideOffset={4}
          collisionPadding={8}
          className="z-60 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-line bg-raised p-1 shadow-overlay data-[state=open]:animate-overlay"
        >
          <Primitive.Viewport>
            {options.map((option) => (
              <Primitive.Item
                key={option.value}
                value={option.value}
                className="flex h-8 items-center justify-between gap-4 rounded-sm px-2 text-sm text-text outline-none select-none data-highlighted:bg-hover"
              >
                <Primitive.ItemText>{option.label}</Primitive.ItemText>
                <Primitive.ItemIndicator>
                  <Check size={14} aria-hidden className="text-accent-strong" />
                </Primitive.ItemIndicator>
              </Primitive.Item>
            ))}
          </Primitive.Viewport>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

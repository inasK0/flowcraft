import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import { RadioGroup } from 'radix-ui';

type SegmentedProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  className?: string;
};

/** One choice out of a few. A radio group, so arrow keys and announcements come for free. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      orientation="horizontal"
      className={clsx(
        'inline-flex max-w-full gap-0.5 overflow-x-auto rounded-md border border-line bg-canvas p-0.5',
        className,
      )}
    >
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <RadioGroup.Item
          key={option}
          value={option}
          className="inline-flex h-7.5 shrink-0 items-center gap-1.5 rounded-sm px-3 text-xs font-medium text-muted transition-colors duration-120 hover:text-text data-[state=checked]:bg-raised data-[state=checked]:text-text data-[state=checked]:shadow-[0_0_0_1px_var(--line-strong)]"
        >
          {Icon && <Icon size={14} aria-hidden />}
          {text}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

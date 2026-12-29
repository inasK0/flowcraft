import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Tooltip } from './tooltip';

const variants = {
  primary: 'bg-accent text-accent-ink hover:brightness-105 active:brightness-95',
  secondary: 'border border-line bg-raised text-text hover:border-line-strong hover:bg-hover',
  ghost: 'text-muted hover:bg-hover hover:text-text',
  danger: 'bg-danger-fill text-on-danger hover:brightness-110',
} as const;

const sizes = {
  sm: 'h-8 gap-1.5 px-2.5 text-xs',
  md: 'h-9 gap-2 px-3.5 text-sm',
} as const;

const base =
  'inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap ' +
  'transition-[background-color,border-color,color,filter] duration-120 select-none ' +
  'disabled:pointer-events-none disabled:opacity-45';

type StyleProps = { variant?: keyof typeof variants; size?: keyof typeof sizes };

/** Exported so links can look like buttons without pretending to be one for assistive technology. */
export function buttonClass({ variant = 'secondary', size = 'md' }: StyleProps = {}) {
  return clsx(base, variants[variant], sizes[size]);
}

type ButtonProps = ComponentProps<'button'> & StyleProps & { icon?: LucideIcon };

export function Button({ variant, size, icon: Icon, className, children, ...props }: ButtonProps) {
  return (
    <button type="button" className={clsx(buttonClass({ variant, size }), className)} {...props}>
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label' | 'children'> & {
  icon: LucideIcon;
  /** Read by screen readers and shown as the tooltip. */
  label: string;
  shortcut?: ReactNode;
  variant?: 'ghost' | 'secondary';
  size?: keyof typeof sizes;
  tooltipSide?: 'top' | 'bottom' | 'left' | 'right';
  iconClassName?: string;
};

export function IconButton({
  icon: Icon,
  label,
  shortcut,
  variant = 'ghost',
  size = 'sm',
  tooltipSide,
  className,
  iconClassName,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        type="button"
        aria-label={label}
        className={clsx(base, variants[variant], size === 'sm' ? 'size-8' : 'size-9', className)}
        {...props}
      >
        <Icon size={16} aria-hidden className={iconClassName} />
      </button>
    </Tooltip>
  );
}

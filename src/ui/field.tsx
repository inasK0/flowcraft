import clsx from 'clsx';
import { Search, X } from 'lucide-react';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const control =
  'w-full rounded-md border bg-canvas text-text placeholder:text-faint ' +
  'transition-colors duration-120 hover:border-line-strong disabled:opacity-50';

type ControlProps = { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string };

type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | undefined;
  hideLabel?: boolean;
  /** Extra control on the label row, such as "Insert variable". */
  action?: ReactNode;
  className?: string;
  children: (props: ControlProps) => ReactNode;
};

/** Ties a label, a hint and an error to one control, so every form is announced the same way. */
export function Field({ label, hint, error, hideLabel, action, className, children }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className={clsx('flex min-w-0 flex-col gap-1.5', className)}>
      <div
        className={clsx(
          'flex min-h-5 items-center justify-between gap-2',
          hideLabel && !action && 'sr-only',
        )}
      >
        <label
          htmlFor={id}
          className={clsx('text-xs font-medium text-muted', hideLabel && 'sr-only')}
        >
          {label}
        </label>
        {action}
      </div>
      {children({
        id,
        'aria-invalid': error !== undefined,
        ...(message !== undefined && { 'aria-describedby': messageId }),
      })}
      {message !== undefined && (
        <p id={messageId} className={clsx('text-xs', error ? 'text-danger' : 'text-faint')}>
          {message}
        </p>
      )}
    </div>
  );
}

const borderOf = (invalid: ComponentProps<'input'>['aria-invalid']) =>
  invalid === true ? 'border-danger' : 'border-line';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      autoComplete="off"
      className={clsx(control, borderOf(props['aria-invalid']), 'h-9 px-2.5 text-sm', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={clsx(
        control,
        borderOf(props['aria-invalid']),
        'resize-y px-2.5 py-2 text-sm',
        className,
      )}
      {...props}
    />
  );
}

type SearchInputProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  ref?: ComponentProps<'input'>['ref'];
};

export function SearchInput({ label, value, onChange, className, ref }: SearchInputProps) {
  const { t } = useTranslation();
  return (
    <div className={clsx('relative', className)}>
      <Search
        size={16}
        aria-hidden
        className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-faint"
      />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        autoComplete="off"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.stopPropagation();
            onChange('');
          }
        }}
        className={clsx(control, 'h-9 border-line ps-8.5 pe-8 text-sm')}
      />
      {value && (
        <button
          type="button"
          aria-label={t('common.clearFilters')}
          onClick={() => onChange('')}
          className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-faint hover:text-text"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}

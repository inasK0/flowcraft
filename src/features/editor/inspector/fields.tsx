import { Braces, Plus, Trash2 } from 'lucide-react';
import { useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@/ui/button';
import { Field, Input, Textarea } from '@/ui/field';
import { Menu } from '@/ui/menu';

export type FormContext = {
  /** Message for a field of the node, already translated. */
  errorOf: (field: string) => string | undefined;
  /** Data paths that exist by the time this node runs. */
  variables: string[];
};

type TextFieldProps = {
  form: FormContext;
  name: string;
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  /** Code, URLs and data paths stay left to right and monospaced in every language. */
  code?: boolean;
  /** Offers a menu that inserts `{{path}}` at the cursor. */
  template?: boolean;
  /** Suggests data paths while typing, for fields that hold a path and nothing else. */
  suggestPaths?: boolean;
  className?: string;
};

export function TextField({
  form,
  name,
  label,
  hint,
  value,
  onChange,
  rows,
  code,
  template,
  suggestPaths,
  className,
}: TextFieldProps) {
  const control = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const listId = useId();
  const codeProps = code
    ? { dir: 'ltr', spellCheck: false, className: 'font-mono text-xs!' }
    : { dir: 'auto' };

  const insert = (path: string) => {
    const start = control.current?.selectionStart ?? value.length;
    const end = control.current?.selectionEnd ?? start;
    const text = `{{${path}}}`;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      control.current?.focus();
      control.current?.setSelectionRange(start + text.length, start + text.length);
    });
  };

  return (
    <Field
      label={label}
      hint={hint}
      error={form.errorOf(name)}
      className={className ?? ''}
      action={template && <VariableMenu variables={form.variables} onPick={insert} />}
    >
      {(aria) => {
        const props = {
          ...aria,
          ...codeProps,
          ref: control,
          value,
          onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        };
        return rows ? (
          <Textarea rows={rows} {...props} />
        ) : (
          <>
            <Input {...props} {...(suggestPaths && { list: listId })} />
            {suggestPaths && (
              <datalist id={listId}>
                {form.variables.map((path) => (
                  <option key={path} value={path} />
                ))}
              </datalist>
            )}
          </>
        );
      }}
    </Field>
  );
}

function VariableMenu({
  variables,
  onPick,
}: {
  variables: string[];
  onPick: (path: string) => void;
}) {
  const { t } = useTranslation();
  const items = variables.map((path) => ({ label: path, onSelect: () => onPick(path) }));
  const nothing = { label: t('inspector.noVariables'), disabled: true, onSelect: () => {} };
  return (
    <Menu
      groups={[items.length > 0 ? items : [nothing]]}
      trigger={
        <button
          type="button"
          className="-my-1 inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-2xs text-faint hover:bg-hover hover:text-text"
        >
          <Braces size={12} aria-hidden />
          {t('inspector.insertVariable')}
        </button>
      }
    />
  );
}

type RowsProps<T extends { id: string }> = {
  title: string;
  rows: T[];
  error?: string | undefined;
  rowLabel: (index: number) => string;
  removeLabel: (index: number) => string;
  addLabel: string;
  onAdd: () => void;
  onRemove: (id: string) => void;
  children: (row: T, index: number, change: (changes: Partial<T>) => void) => ReactNode;
  onChange: (rows: T[]) => void;
};

/** An editable list of small records: the rules of a condition, the values of a data node. */
export function Rows<T extends { id: string }>(props: RowsProps<T>) {
  const {
    title,
    rows,
    error,
    rowLabel,
    removeLabel,
    addLabel,
    onAdd,
    onRemove,
    children,
    onChange,
  } = props;
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1.5 text-xs font-medium text-muted">{title}</legend>
      {rows.map((row, index) => (
        <div
          key={row.id}
          role="group"
          aria-label={rowLabel(index)}
          className="flex flex-col gap-2.5 rounded-md border border-line p-3"
        >
          <div className="-my-1 flex items-center justify-between">
            <span className="text-xs text-faint">{rowLabel(index)}</span>
            <IconButton
              icon={Trash2}
              label={removeLabel(index)}
              onClick={() => onRemove(row.id)}
              className="-me-1.5 size-7!"
            />
          </div>
          {children(row, index, (changes) =>
            onChange(rows.map((item) => (item.id === row.id ? { ...item, ...changes } : item))),
          )}
        </div>
      ))}
      {error && <p className="text-xs text-danger">{error}</p>}
      <Button size="sm" icon={Plus} onClick={onAdd} className="self-start">
        {addLabel}
      </Button>
    </fieldset>
  );
}

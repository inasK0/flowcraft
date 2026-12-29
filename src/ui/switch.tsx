import { Switch as Primitive } from 'radix-ui';
import { useId, type ReactNode } from 'react';

type SwitchRowProps = {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function SwitchRow({ label, hint, checked, onChange }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6">
      <div>
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="text-xs text-faint">
            {hint}
          </p>
        )}
      </div>
      <Primitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        {...(hint !== undefined && { 'aria-describedby': `${id}-hint` })}
        className="flex h-5.5 w-10 shrink-0 items-center rounded-full border border-line-strong bg-canvas px-0.5 transition-colors duration-120 data-[state=checked]:border-transparent data-[state=checked]:bg-accent"
      >
        <Primitive.Thumb className="size-4 rounded-full bg-muted transition-[translate,background-color] duration-120 data-[state=checked]:translate-x-4.5 data-[state=checked]:bg-accent-ink rtl:data-[state=checked]:-translate-x-4.5" />
      </Primitive.Root>
    </div>
  );
}

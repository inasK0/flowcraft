import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { Toast as Primitive } from 'radix-ui';
import { useTranslation } from 'react-i18next';
import { create } from 'zustand';
import { useDirection } from './direction';

type Toast = {
  id: number;
  message: string;
  tone: 'success' | 'error';
  action?: { label: string; onClick: () => void };
};

const useToasts = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let nextId = 1;

const dismiss = (id: number) =>
  useToasts.setState(({ toasts }) => ({ toasts: toasts.filter((toast) => toast.id !== id) }));

/** Callable from anywhere, including code outside React. Shows at most three at a time. */
export function toast(message: string, options: Partial<Pick<Toast, 'tone' | 'action'>> = {}) {
  const entry: Toast = { id: nextId++, message, tone: 'success', ...options };
  useToasts.setState(({ toasts }) => ({ toasts: [...toasts.slice(-2), entry] }));
}

export function Toaster() {
  const { t } = useTranslation();
  const toasts = useToasts((state) => state.toasts);
  const direction = useDirection();
  return (
    <Primitive.Provider
      label={t('common.notification')}
      duration={5000}
      swipeDirection={direction === 'rtl' ? 'left' : 'right'}
    >
      {toasts.map(({ id, message, tone, action }) => (
        <Primitive.Root
          key={id}
          onOpenChange={(open) => !open && dismiss(id)}
          className="flex animate-rise items-center gap-3 rounded-md border border-line bg-raised py-2 ps-3 pe-2 shadow-overlay data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x)"
        >
          {tone === 'error' ? (
            <CircleAlert size={16} aria-hidden className="shrink-0 text-danger" />
          ) : (
            <CircleCheck size={16} aria-hidden className="shrink-0 text-success" />
          )}
          <Primitive.Description className="min-w-0 flex-1 text-sm break-words">
            {message}
          </Primitive.Description>
          {action && (
            <Primitive.Action
              altText={action.label}
              onClick={action.onClick}
              className="rounded-sm px-2 py-1 text-xs font-semibold text-accent-strong hover:bg-hover"
            >
              {action.label}
            </Primitive.Action>
          )}
          <Primitive.Close
            aria-label={t('common.close')}
            className="rounded-sm p-1.5 text-faint hover:bg-hover hover:text-text"
          >
            <X size={14} aria-hidden />
          </Primitive.Close>
        </Primitive.Root>
      ))}
      <Primitive.Viewport
        label={t('common.notifications')}
        className="fixed end-4 bottom-20 z-70 flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-2 outline-none md:bottom-4"
      />
    </Primitive.Provider>
  );
}

import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/shared/lib/utils';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
  success: {
    icon: <CircleCheck className="size-[18px]" aria-hidden="true" />,
    accent: 'bg-brand-50 text-brand-700',
    bar: 'bg-brand-500',
  },
  error: {
    icon: <CircleAlert className="size-[18px]" aria-hidden="true" />,
    accent: 'bg-red-50 text-red-600 dark:text-red-400',
    bar: 'bg-red-500',
  },
  warning: {
    icon: <TriangleAlert className="size-[18px]" aria-hidden="true" />,
    accent: 'bg-amber-50 text-amber-700',
    bar: 'bg-amber-500',
  },
  info: {
    icon: <Info className="size-[18px]" aria-hidden="true" />,
    accent: 'bg-sky-50 text-sky-700',
    bar: 'bg-sky-500',
  },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Map());
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input) => {
      const normalized =
        typeof input === 'string'
          ? { title: input, variant: 'success' }
          : {
              title: input.title || input.message || 'Notification',
              description: input.description,
              variant: input.variant ?? input.type ?? 'success',
              duration: input.duration,
            };

      counter.current += 1;
      const id = `toast-${Date.now()}-${counter.current}`;
      const item = {
        id,
        title: normalized.title,
        description: normalized.description,
        variant: VARIANT_STYLES[normalized.variant] ? normalized.variant : 'success',
      };
      setItems((current) => [...current.slice(-2), item]);
      const duration = normalized.duration ?? (item.variant === 'error' ? 5200 : 3600);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
      return id;
    },
    [dismiss]
  );

  // Backwards-compatible aliases used by existing ToastContext consumers
  const api = useMemo(
    () => ({
      toast,
      notify: toast,
      addToast: toast,
      dismiss,
      dismissToast: dismiss,
      toasts: items,
    }),
    [toast, dismiss, items]
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      active.forEach((timer) => clearTimeout(timer));
      active.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-3 bottom-3 z-[120] flex flex-col items-end gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5"
      >
        {items.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          return (
            <div
              key={item.id}
              role={item.variant === 'error' ? 'alert' : 'status'}
              className="toast-enter pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-2xl border border-line bg-surface p-3.5 pr-10 shadow-[0_22px_55px_-20px_rgba(19,35,31,0.4)] sm:w-[372px]"
            >
              <span className={cn('absolute inset-y-0 left-0 w-1', style.bar)} aria-hidden="true" />
              <span
                className={cn(
                  'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px]',
                  style.accent
                )}
              >
                {style.icon}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[13px] font-bold leading-5 text-ink">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="absolute right-2.5 top-2.5 inline-flex size-6 items-center justify-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}

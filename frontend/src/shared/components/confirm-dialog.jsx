import { CircleAlert, Info, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/shared/ui/dialog';

const TONE_STYLES = {
  danger: {
    badge: 'bg-red-50 text-red-600 ring-red-100 dark:text-red-400',
    icon: <TriangleAlert className="size-5" strokeWidth={2} aria-hidden="true" />,
  },
  warning: {
    badge: 'bg-amber-50 text-amber-700 ring-amber-100',
    icon: <CircleAlert className="size-5" strokeWidth={2} aria-hidden="true" />,
  },
  primary: {
    badge: 'bg-brand-50 text-brand-700 ring-brand-100',
    icon: <Info className="size-5" strokeWidth={2} aria-hidden="true" />,
  },
};

/** Required confirmation step for destructive or hard-to-undo actions. */
export function ConfirmDialog({
  open,
  onOpenChange,
  onClose,
  title,
  description,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  loading = false,
  requireAcknowledge = false,
  acknowledgeLabel = 'I understand this action cannot be undone.',
  blockedReason,
  children,
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const styles = TONE_STYLES[tone] || TONE_STYLES.danger;
  const handleClose = (next) => {
    if (!next) setAcknowledged(false);
    if (onOpenChange) onOpenChange(next);
    else if (!next && onClose) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[440px] p-6"
        onEscapeKeyDown={(event) => loading && event.preventDefault()}
        onPointerDownOutside={(event) => loading && event.preventDefault()}
      >
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1',
              styles.badge
            )}
          >
            {styles.icon}
          </span>
          <div className="min-w-0 pt-0.5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="mt-1.5">{description || message}</DialogDescription>
          </div>
        </div>

        {blockedReason ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-medium text-red-700"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{blockedReason}</span>
          </div>
        ) : null}

        {requireAcknowledge && !blockedReason ? (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5 text-[12.5px] font-medium text-ink-soft">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
              className="mt-0.5 size-4 rounded border-line-strong accent-brand-600"
            />
            <span>{acknowledgeLabel}</span>
          </label>
        ) : null}

        {children ? <div className="mt-5">{children}</div> : null}

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={() => handleClose(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          {!blockedReason ? (
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              onClick={onConfirm}
              loading={loading}
              disabled={requireAcknowledge && !acknowledged}
              autoFocus
            >
              {confirmLabel}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

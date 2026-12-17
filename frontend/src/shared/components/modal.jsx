import { cn } from '@/shared/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';

/** Standard modal shell: fixed header, scrollable body, optional sticky footer. */
export function Modal({
  open,
  onOpenChange,
  onClose,
  busy = false,
  title,
  description,
  children,
  footer,
  className,
  bodyClassName,
  headerClassName,
  footerClassName,
  showCloseButton = true,
}) {
  const handleOpenChange = (next) => {
    if (busy && !next) return;
    if (onOpenChange) onOpenChange(next);
    else if (!next && onClose) onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={showCloseButton && !busy}
        onEscapeKeyDown={(event) => busy && event.preventDefault()}
        onPointerDownOutside={(event) => busy && event.preventDefault()}
        className={cn('flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0', className)}
      >
        <DialogHeader className={cn('shrink-0 border-b border-line px-6 py-5', headerClassName)}>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <div className={cn('min-h-0 flex-1 overflow-y-auto px-6 py-5', bodyClassName)}>{children}</div>
        {footer ? (
          <DialogFooter
            className={cn('shrink-0 border-t border-line bg-surface-subtle px-6 py-4', footerClassName)}
          >
            {footer}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

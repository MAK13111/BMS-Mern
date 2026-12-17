export { ToastProvider, useToast } from '../../toast/ToastProvider.jsx';

export function ToastItem({ toast, onDismiss }) {
  return (
    <div role={toast.variant === 'error' ? 'alert' : 'status'}>
      {toast.title || toast.message}
      {onDismiss ? (
        <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification" />
      ) : null}
    </div>
  );
}

export function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;
  return (
    <div>
      {toasts.slice(0, 3).map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

export default ToastContainer;

'use client';

import { useEffect } from 'react';
import { CheckCircle2, Download, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'download' | 'warning' | 'info';

export type ToastData = {
  id: string;
  message: string;
  type: ToastType;
};

type ToastProps = {
  toast: ToastData;
  onDismiss: (id: string) => void;
};

const ICONS = {
  success: CheckCircle2,
  download: Download,
  warning: AlertTriangle,
  info: Info,
};

const TOAST_CLASSES = {
  success: 'toast-success',
  download: 'toast-download',
  warning: 'toast-warning',
  info: 'toast-info',
};

function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 3500);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const Icon = ICONS[toast.type];

  return (
    <div className={`toast ${TOAST_CLASSES[toast.type]}`} role="status" aria-live="polite">
      <Icon size={15} className="toast-icon" />
      <span>{toast.message}</span>
      <button
        className="toast-dismiss"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <X size={13} />
      </button>
    </div>
  );
}

type ToastContainerProps = {
  toasts: ToastData[];
  onDismiss: (id: string) => void;
};

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (!toasts.length) return null;
  return (
    <div className="toast-container" aria-label="Notifications">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

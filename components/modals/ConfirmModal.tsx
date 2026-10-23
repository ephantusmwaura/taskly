'use client';

import { AlertTriangle, Info, Trash2, Download, X } from 'lucide-react';

type ConfirmVariant = 'danger' | 'warning' | 'info' | 'download';

type ConfirmModalProps = {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  onConfirm: () => void;
  onCancel: () => void;
};

const VARIANT_ICONS = {
  danger: Trash2,
  warning: AlertTriangle,
  info: Info,
  download: Download,
};

const VARIANT_COLORS = {
  danger: 'confirm-icon-danger',
  warning: 'confirm-icon-warning',
  info: 'confirm-icon-info',
  download: 'confirm-icon-info',
};

const VARIANT_BTN = {
  danger: 'confirm-btn-danger',
  warning: 'confirm-btn-warning',
  info: 'confirm-btn-info',
  download: 'confirm-btn-info',
};

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'info',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  const Icon = VARIANT_ICONS[variant];

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
      >
        <div className="confirm-header">
          <div className={`confirm-icon-wrap ${VARIANT_COLORS[variant]}`}>
            <Icon size={20} />
          </div>
          <button
            className="icon-button"
            onClick={onCancel}
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>

        <h3 id="confirm-title" className="confirm-title">{title}</h3>
        <p id="confirm-message" className="confirm-message">{message}</p>

        <div className="confirm-actions">
          <button
            type="button"
            className="secondary-button confirm-cancel-btn"
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`primary-button ${VARIANT_BTN[variant]}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

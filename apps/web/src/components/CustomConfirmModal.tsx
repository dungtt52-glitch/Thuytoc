import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface CustomConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function CustomConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: CustomConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 95 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      data-testid="custom-confirm-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="dark-modal hud-glass-elevated" style={{ maxWidth: 410 }}>
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} color={danger ? '#e56f76' : '#e2a23b'} />
            <h3 id="confirm-modal-title" className="drawer-title" style={{ fontSize: 18 }}>
              {title}
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-ghost-dark btn-icon btn-sm"
            onClick={onCancel}
            disabled={busy}
            aria-label="Đóng hộp thoại"
          >
            <X size={16} />
          </button>
        </div>
        <div className="drawer-body">
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--text-on-dark-secondary)' }}>
            {description}
          </p>
        </div>
        <div className="drawer-footer" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-ghost-dark btn-sm"
            data-testid="custom-confirm-cancel-btn"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}`}
            data-testid="custom-confirm-ok-btn"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Đang xử lý...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

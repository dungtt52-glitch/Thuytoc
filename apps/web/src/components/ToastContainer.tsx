import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../types/ui';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'ok'
            ? CheckCircle2
            : t.tone === 'warn'
              ? AlertTriangle
              : t.tone === 'error'
                ? XCircle
                : Info;
        const iconColor =
          t.tone === 'ok'
            ? '#3eb47f'
            : t.tone === 'warn'
              ? '#e2a23b'
              : t.tone === 'error'
                ? '#d94f57'
                : '#4d98d8';

        return (
          <div key={t.id} className={`toast-item toast-${t.tone}`}>
            <Icon size={18} color={iconColor} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{t.title}</div>
              {t.message && (
                <div style={{ fontSize: 12, color: 'var(--text-on-dark-secondary)', marginTop: 2 }}>
                  {t.message}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Đóng thông báo"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-on-dark-muted)',
                cursor: 'pointer',
                padding: 2,
              }}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

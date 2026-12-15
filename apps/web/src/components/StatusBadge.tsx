import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';

export type BadgeTone = 'ok' | 'warn' | 'danger' | 'info';

interface StatusBadgeProps {
  tone: BadgeTone;
  label: string;
  surface?: 'dark' | 'light';
}

export function StatusBadge({ tone, label, surface = 'dark' }: StatusBadgeProps) {
  const Icon =
    tone === 'ok'
      ? CheckCircle2
      : tone === 'warn'
        ? AlertTriangle
        : tone === 'danger'
          ? XCircle
          : Info;

  const cls =
    surface === 'light'
      ? tone === 'ok'
        ? 'status-ok-light'
        : tone === 'warn'
          ? 'status-warn-light'
          : tone === 'danger'
            ? 'status-danger-light'
            : 'status-info'
      : `status-${tone}`;

  return (
    <span className={`status-badge ${cls}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

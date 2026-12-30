import { AlertTriangle, Bell, CheckCircle2, X, XCircle } from 'lucide-react';

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
}

interface NotificationToastProps {
  notices: ToastNotice[];
  onDismiss: (id: string) => void;
}

export function NotificationToast({ notices, onDismiss }: NotificationToastProps) {
  if (notices.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Live transit notifications"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 w-[min(360px,calc(100vw-2rem))] pointer-events-none"
    >
      {notices.map((notice) => {
        const tone =
          notice.severity === 'success'
            ? 'border-emerald-200 bg-surface'
            : notice.severity === 'warning'
              ? 'border-amber-200 bg-surface'
              : notice.severity === 'error'
                ? 'border-red-200 bg-surface'
                : 'border-line bg-surface';

        const iconColor =
          notice.severity === 'success'
            ? 'text-nominal'
            : notice.severity === 'warning'
              ? 'text-warning'
              : notice.severity === 'error'
                ? 'text-danger'
                : 'text-accent';

        return (
          <div
            key={notice.id}
            role="status"
            data-testid="notification-toast"
            className={`pointer-events-auto rounded-xl border ${tone} shadow-lg p-3.5 flex items-start gap-2.5 animate-modal-pop`}
          >
            {notice.severity === 'success' ? (
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            ) : notice.severity === 'warning' ? (
              <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            ) : notice.severity === 'error' ? (
              <XCircle className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            ) : (
              <Bell className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-bold text-ink leading-snug">
                {notice.title}
              </div>
              <p className="text-xs text-muted leading-snug">
                {notice.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(notice.id)}
              aria-label={`Dismiss notification ${notice.title}`}
              className="p-1 text-faint hover:text-ink rounded cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

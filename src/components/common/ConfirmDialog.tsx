import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  tone?: 'default' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  description,
  confirmText = '确认',
  cancelText = '取消',
  showCancel = true,
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        onConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onCancel, onConfirm, open]);

  if (!open) return null;

  const iconClass = tone === 'danger'
    ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300'
    : 'bg-primary-100 text-primary-600 dark:bg-primary-900/40 dark:text-primary-200';
  const confirmClass = tone === 'danger'
    ? 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-rose-600/20 transition hover:bg-rose-700'
    : 'btn-primary';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 px-4 py-6 backdrop-blur-md" onMouseDown={onCancel}>
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.22)] dark:border-white/10 dark:bg-surface-dark"
        onMouseDown={event => event.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top_left,rgba(76,110,245,0.22),transparent_36%),linear-gradient(135deg,rgba(240,244,255,0.96),rgba(255,255,255,0)_76%)] dark:bg-[radial-gradient(circle_at_top_left,rgba(92,124,250,0.22),transparent_36%),linear-gradient(135deg,rgba(54,79,199,0.18),rgba(26,27,30,0)_76%)]" />

        <div className="relative z-10 flex items-start justify-between gap-4 px-5 pt-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ${iconClass}`}>
              <AlertTriangle size={21} />
            </div>
            <div className="min-w-0 pt-0.5">
              <h2 className="text-base font-bold tracking-tight text-slate-950 dark:text-text-dark">{title}</h2>
              <p className="mt-1 text-sm leading-6 text-text-light dark:text-text-dark">{message}</p>
            </div>
          </div>
          <button className="btn-icon rounded-full bg-white/70 shadow-sm hover:bg-white dark:bg-white/10 dark:hover:bg-white/15" onClick={onCancel} title="关闭">
            <X size={16} />
          </button>
        </div>

        {description && (
          <div className="relative z-10 mx-5 mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/75 px-4 py-3 text-xs leading-5 text-text-light-secondary dark:border-white/10 dark:bg-white/5 dark:text-text-dark-secondary">
            {description}
          </div>
        )}

        <div className="relative z-10 mt-5 flex items-center justify-end gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-4 dark:border-white/10 dark:bg-surface-dark-alt/40">
          {showCancel && <button className="btn-ghost" onClick={onCancel}>{cancelText}</button>}
          <button className={confirmClass} onClick={onConfirm}>{confirmText}</button>
        </div>
      </div>
    </div>
  );
}
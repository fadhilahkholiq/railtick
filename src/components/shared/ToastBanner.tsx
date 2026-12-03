import { X } from 'lucide-react';
import { useWorkspaceStore } from '../../store';

export function ToastBanner() {
  const toast = useWorkspaceStore((s) => s.toast);
  const dismissToast = useWorkspaceStore((s) => s.dismissToast);

  if (!toast) {
    return null;
  }

  const borderColor =
    toast.severity === 'error'
      ? 'border-danger text-danger'
      : toast.severity === 'warning'
        ? 'border-warning text-ink'
        : 'border-hairline-strong text-ink';

  const prefix =
    toast.severity === 'error' ? '[!]' : toast.severity === 'warning' ? '[~]' : '[i]';

  return (
    <div
      role="status"
      className={`max-w-[1200px] mx-auto mt-md px-lg py-sm rounded-sm border bg-surface-soft flex items-center justify-between gap-md text-caption-md ${borderColor}`}
    >
      <div className="flex items-center gap-sm min-w-0">
        <span className="font-bold shrink-0">{prefix}</span>
        <span className="truncate">{toast.message}</span>
      </div>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss notification"
        className="p-xs rounded-sm hover:bg-surface-card text-mute hover:text-ink cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

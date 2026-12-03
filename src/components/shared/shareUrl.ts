import type { Locale } from '../../core/i18n';
import { useWorkspaceStore } from '../../store';

export async function copyWorkspaceShareUrl(locale: Locale): Promise<boolean> {
  const { serializeToHash, showToast } = useWorkspaceStore.getState();
  const result = serializeToHash();
  if (typeof window === 'undefined') {
    return false;
  }

  window.history.replaceState(null, '', result.hash);
  const fullUrl = window.location.href;
  try {
    await navigator.clipboard.writeText(fullUrl);
    return true;
  } catch {
    showToast(
      'info',
      locale === 'id'
        ? 'URL diperbarui di bilah alamat.'
        : 'Share hash updated in address bar.',
    );
    return false;
  }
}

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useWorkspaceStore } from '../../store';
import { copyWorkspaceShareUrl } from './shareUrl';

export function ShareButton() {
  const locale = useWorkspaceStore((s) => s.locale);
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const didCopy = await copyWorkspaceShareUrl(locale);
    if (didCopy) {
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        void handleShare();
      }}
      aria-label={locale === 'id' ? 'Salin tautan berbagi' : 'Copy shareable URL'}
      className="inline-flex items-center gap-xs h-[36px] px-[14px] rounded-sm bg-primary text-on-primary hover:bg-ink-deep text-caption-md font-medium cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-accent"
      title={locale === 'id' ? 'Salin tautan berbagi (#s=...) [S]' : 'Copy shareable URL (#s=...) [S]'}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
      <span>{copied ? (locale === 'id' ? 'Tersalin' : 'Copied') : locale === 'id' ? 'Bagikan' : 'Share'}</span>
    </button>
  );
}

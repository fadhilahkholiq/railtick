import { BookOpen, Code2 } from 'lucide-react';
import { buildLocalePathname } from '../../core/seo';
import { useWorkspaceStore, type WorkspaceMode } from '../../store';
import { ShareButton } from './ShareButton';

interface TopNavProps {
  onOpenPresets?: () => void;
  onOpenExport?: () => void;
}

function FlagUsIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 12"
      className="w-[16px] h-[12px] rounded-[2px] border border-hairline shrink-0"
    >
      <rect width="16" height="12" fill="#ffffff" />
      <rect y="0" width="16" height="1.7" fill="#b22234" />
      <rect y="3.4" width="16" height="1.7" fill="#b22234" />
      <rect y="6.8" width="16" height="1.7" fill="#b22234" />
      <rect y="10.2" width="16" height="1.8" fill="#b22234" />
      <rect width="7.5" height="6.8" fill="#3c3b6e" />
      <circle cx="2.1" cy="2" r="0.6" fill="#ffffff" />
      <circle cx="4.8" cy="2" r="0.6" fill="#ffffff" />
      <circle cx="3.4" cy="3.5" r="0.6" fill="#ffffff" />
      <circle cx="2.1" cy="5" r="0.6" fill="#ffffff" />
      <circle cx="4.8" cy="5" r="0.6" fill="#ffffff" />
    </svg>
  );
}

function FlagIdIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 12"
      className="w-[16px] h-[12px] rounded-[2px] border border-hairline shrink-0"
    >
      <rect width="16" height="6" fill="#e70011" />
      <rect y="6" width="16" height="6" fill="#ffffff" />
    </svg>
  );
}

export function TopNav({ onOpenPresets, onOpenExport }: TopNavProps) {
  const mode = useWorkspaceStore((s) => s.mode);
  const locale = useWorkspaceStore((s) => s.locale);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const setLocale = useWorkspaceStore((s) => s.setLocale);

  const tabs: Array<{ id: WorkspaceMode; label: string; shortcut: string }> = [
    { id: 'regex', label: 'Regex', shortcut: '1' },
    { id: 'cron', label: 'Cron', shortcut: '2' },
  ];

  return (
    <header className="w-full min-h-[56px] bg-canvas border-b border-hairline">
      <div className="max-w-[1200px] mx-auto px-md sm:px-lg py-xs sm:py-0 sm:h-[56px] flex flex-wrap items-center justify-between gap-x-md gap-y-xs">
        <div className="flex items-center gap-md sm:gap-xl h-[44px] sm:h-full">
          <div className="flex items-center gap-sm shrink-0">
            <span className="inline-flex items-center justify-center px-[6px] py-[2px] rounded-sm bg-surface-dark text-on-dark text-caption-md font-bold leading-none">
              rt
            </span>
            <span className="text-heading-md font-bold tracking-normal text-ink">RailTick</span>
          </div>

          <nav aria-label="Workspace mode" className="flex items-center h-full">
            {tabs.map((tab) => {
              const isActive = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${tab.label} [${tab.shortcut}]`}
                  className={`h-full px-md sm:px-[16px] text-button-md font-medium border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                    isActive
                      ? 'border-ink text-ink'
                      : 'border-transparent text-mute hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-xs sm:gap-sm flex-wrap">
          <button
            type="button"
            disabled={!onOpenPresets}
            onClick={onOpenPresets}
            aria-label={locale === 'id' ? 'Buka preset contoh' : 'Open curated presets'}
            title={
              locale === 'id'
                ? 'Buka preset contoh [P]'
                : 'Browse curated presets [P]'
            }
            className="inline-flex items-center gap-xs h-[36px] px-[10px] sm:px-[12px] rounded-sm border border-hairline bg-canvas text-caption-md text-ink disabled:bg-surface-card disabled:text-ash disabled:cursor-not-allowed cursor-pointer hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-accent"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{locale === 'id' ? 'Preset' : 'Presets'}</span>
          </button>

          <button
            type="button"
            disabled={!onOpenExport}
            onClick={onOpenExport}
            aria-label={locale === 'id' ? 'Buka modal ekspor kode' : 'Open code export modal'}
            title={
              locale === 'id'
                ? 'Ekspor kode & konfigurasi [E]'
                : 'Export code & config [E]'
            }
            className="inline-flex items-center gap-xs h-[36px] px-[10px] sm:px-[12px] rounded-sm border border-hairline bg-canvas text-caption-md text-ink disabled:bg-surface-card disabled:text-ash disabled:cursor-not-allowed cursor-pointer hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{locale === 'id' ? 'Ekspor' : 'Export'}</span>
          </button>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center h-[36px] rounded-sm border border-hairline bg-surface-soft p-[2px]"
          >
            {(['en', 'id'] as const).map((loc) => {
              const active = locale === loc;
              return (
                <a
                  key={loc}
                  href={buildLocalePathname(loc)}
                  hrefLang={loc}
                  aria-current={active ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setLocale(loc);
                  }}
                  title={`Switch language to ${loc.toUpperCase()} [L]`}
                  className={`inline-flex items-center gap-[5px] h-full px-[8px] rounded-sm text-caption-md font-medium uppercase leading-tight cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    active ? 'bg-primary text-on-primary' : 'text-mute hover:text-ink'
                  }`}
                >
                  {loc === 'en' ? <FlagUsIcon /> : <FlagIdIcon />}
                  <span>{loc}</span>
                </a>
              );
            })}
          </div>

          <ShareButton />
        </div>
      </div>
    </header>
  );
}

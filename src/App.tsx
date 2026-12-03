import { useEffect, useState } from 'react';
import { CronWorkspace } from './components/cron';
import { RegexWorkspace } from './components/regex';
import {
  ExportModal,
  PresetDrawer,
  ToastBanner,
  TopNav,
  copyWorkspaceShareUrl,
} from './components/shared';
import { SEO_METADATA, getLocaleFromPathname } from './core/seo';
import { syncDocumentSeoTags, useRegexStore, useWorkspaceStore } from './store';

function GitHubIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      className="w-4 h-4 shrink-0"
    >
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  return target.closest('.cm-editor') !== null;
}

export function App() {
  const mode = useWorkspaceStore((s) => s.mode);
  const locale = useWorkspaceStore((s) => s.locale);

  const [presetsOpen, setPresetsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    const syncFromLocation = () => {
      const pathLocale = getLocaleFromPathname(window.location.pathname);
      useWorkspaceStore.getState().setLocale(pathLocale, { historyMode: 'none' });
      if (window.location.hash.length > 1) {
        useWorkspaceStore.getState().hydrateFromHash(window.location.hash);
      } else {
        syncDocumentSeoTags(pathLocale);
      }
      void useRegexStore.getState().runEvaluationNow();
    };

    syncFromLocation();
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        return;
      }

      if (e.key === 'Escape') {
        setPresetsOpen(false);
        setExportOpen(false);
        return;
      }

      const editable = isEditableTarget(e.target);
      if (editable && !e.altKey) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === '1') {
        e.preventDefault();
        useWorkspaceStore.getState().setMode('regex');
      } else if (key === '2') {
        e.preventDefault();
        useWorkspaceStore.getState().setMode('cron');
      } else if (key === 'p') {
        e.preventDefault();
        setExportOpen(false);
        setPresetsOpen((prev) => !prev);
      } else if (key === 'e') {
        e.preventDefault();
        setPresetsOpen(false);
        setExportOpen((prev) => !prev);
      } else if (key === 'l') {
        e.preventDefault();
        const curr = useWorkspaceStore.getState().locale;
        useWorkspaceStore.getState().setLocale(curr === 'en' ? 'id' : 'en');
      } else if (key === 's') {
        e.preventDefault();
        const currLocale = useWorkspaceStore.getState().locale;
        void copyWorkspaceShareUrl(currLocale).then((copied) => {
          if (copied) {
            useWorkspaceStore.getState().showToast(
              'info',
              currLocale === 'id'
                ? 'Tautan berbagi disalin ke clipboard.'
                : 'Share link copied to clipboard.',
            );
          }
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const seoMeta = SEO_METADATA[locale];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <TopNav
        onOpenPresets={() => {
          setExportOpen(false);
          setPresetsOpen(true);
        }}
        onOpenExport={() => {
          setPresetsOpen(false);
          setExportOpen(true);
        }}
      />
      <ToastBanner />

      <main className="flex-1">
        <div className="max-w-[1200px] mx-auto px-md sm:px-lg pt-lg">
          <h1 className="text-heading-md font-bold text-ink">{seoMeta.h1Title}</h1>
          <p className="text-caption-md text-mute">{seoMeta.h1Subtitle}</p>
        </div>

        {mode === 'regex' ? <RegexWorkspace /> : <CronWorkspace />}
      </main>

      <footer className="border-t border-hairline bg-canvas">
        <div className="max-w-[1200px] mx-auto px-md sm:px-lg py-md flex flex-wrap items-center justify-between gap-sm text-caption-md text-mute">
          <div className="flex items-center gap-md">
            <span className="font-bold text-ink">RailTick</span>
            <a
              href="https://github.com/fadhilahkholiq/railtick"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-xs text-ink hover:text-accent transition-colors focus-visible:outline-2 focus-visible:outline-accent rounded-sm"
            >
              <GitHubIcon />
              <span>GitHub</span>
            </a>
          </div>
          <span className="hidden md:inline text-ash">
            [1/2] Mode · [P] Presets · [E] Export · [S] Share · [L] EN/ID
          </span>
        </div>
      </footer>

      {presetsOpen && (
        <PresetDrawer
          open={presetsOpen}
          onClose={() => {
            setPresetsOpen(false);
          }}
        />
      )}
      {exportOpen && (
        <ExportModal
          open={exportOpen}
          onClose={() => {
            setExportOpen(false);
          }}
        />
      )}
    </div>
  );
}

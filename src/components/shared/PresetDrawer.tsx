import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { CRON_PRESETS, type CronPreset } from '../../core/cron';
import { REGEX_PRESETS, type RegexPreset } from '../../core/regex';
import { toCompactRegexTests } from '../../core/share';
import { useCronStore, useRegexStore, useWorkspaceStore, type WorkspaceMode } from '../../store';

interface PresetDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function PresetDrawer({ open, onClose }: PresetDrawerProps) {
  const mode = useWorkspaceStore((s) => s.mode);
  const locale = useWorkspaceStore((s) => s.locale);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const [tab, setTab] = useState<WorkspaceMode>(mode);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const applyRegexPreset = (preset: RegexPreset) => {
    setMode('regex');
    useRegexStore.getState().hydrateFromRegexShare(
      {
        p: preset.pattern,
        f: preset.flags,
        t: preset.sampleText,
        c: toCompactRegexTests(preset.testCases),
      },
      locale,
    );
    void useRegexStore.getState().runEvaluationNow();
    onClose();
  };

  const applyCronPreset = (preset: CronPreset) => {
    setMode('cron');
    const cronStore = useCronStore.getState();
    cronStore.setDialect(preset.dialect);
    cronStore.setPrimaryTimeZone(preset.primaryTimeZone);
    cronStore.setExpression(preset.expression);
    cronStore.setTestCases(preset.testCases);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-deep/40 flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preset-drawer-title"
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="w-full max-w-[460px] h-full bg-canvas border-l border-hairline-strong flex flex-col"
      >
        <div className="px-lg py-md border-b border-hairline bg-surface-soft flex items-center justify-between gap-md">
          <div>
            <h2 id="preset-drawer-title" className="text-heading-md font-bold text-ink">
              [+] {locale === 'id' ? 'Preset Contoh Nyata' : 'Curated Presets'}
            </h2>
            <p className="text-caption-md text-mute">
              {locale === 'id'
                ? 'Muat pola lengkap beserta data uji dan asersi.'
                : 'Load real-world patterns with sample inputs and unit tests.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close presets drawer"
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-mute hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-lg py-sm border-b border-hairline flex gap-xs">
          {(['regex', 'cron'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                }}
                className={`h-[32px] px-md rounded-sm border text-caption-md font-medium capitalize cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-canvas text-ink border-hairline hover:bg-surface-soft'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <div className="p-lg space-y-sm overflow-auto flex-1">
          {tab === 'regex'
            ? REGEX_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    applyRegexPreset(preset);
                  }}
                  className={`w-full text-left p-md rounded-sm border transition-colors cursor-pointer space-y-xs focus-visible:outline-2 focus-visible:outline-accent ${
                    preset.isRedosDemo
                      ? 'border-warning bg-surface-soft hover:border-danger'
                      : 'border-hairline bg-surface-soft hover:border-ink hover:bg-canvas'
                  }`}
                >
                  <div className="flex items-center justify-between gap-sm">
                    <span className="text-body-strong font-bold text-ink">
                      {locale === 'id' ? preset.nameId : preset.nameEn}
                    </span>
                    {preset.isRedosDemo && (
                      <span className="inline-flex items-center gap-xs px-sm py-[1px] rounded-sm bg-surface-dark text-warning text-caption-md font-bold">
                        <AlertTriangle className="w-3 h-3" /> ReDoS
                      </span>
                    )}
                  </div>
                  <p className="text-caption-md text-body leading-snug">
                    {locale === 'id' ? preset.descriptionId : preset.descriptionEn}
                  </p>
                  <code className="block px-sm py-xs rounded-sm border border-hairline bg-canvas text-caption-md text-ink truncate">
                    /{preset.pattern}/{preset.flags}
                  </code>
                </button>
              ))
            : CRON_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    applyCronPreset(preset);
                  }}
                  className={`w-full text-left p-md rounded-sm border transition-colors cursor-pointer space-y-xs focus-visible:outline-2 focus-visible:outline-accent ${
                    preset.isTrapDemo
                      ? 'border-warning bg-surface-soft hover:border-ink'
                      : 'border-hairline bg-surface-soft hover:border-ink hover:bg-canvas'
                  }`}
                >
                  <div className="flex items-center justify-between gap-sm">
                    <span className="text-body-strong font-bold text-ink">
                      {locale === 'id' ? preset.nameId : preset.nameEn}
                    </span>
                    <span className="px-sm py-[1px] rounded-sm border border-hairline bg-canvas text-caption-md text-mute">
                      {preset.dialect}
                    </span>
                  </div>
                  <p className="text-caption-md text-body leading-snug">
                    {locale === 'id' ? preset.descriptionId : preset.descriptionEn}
                  </p>
                  <code className="block px-sm py-xs rounded-sm border border-hairline bg-canvas text-caption-md text-ink">
                    {preset.expression}
                  </code>
                </button>
              ))}
        </div>
      </div>
    </div>
  );
}

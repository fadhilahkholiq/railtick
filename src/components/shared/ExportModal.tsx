import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';
import { exportCronConfig, type CronExportTarget } from '../../core/cron';
import { exportRegexCode, type RegexExportTarget } from '../../core/regex';
import { useCronStore, useRegexStore, useWorkspaceStore } from '../../store';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

const REGEX_TARGETS: Array<{ id: RegexExportTarget; label: string }> = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'php', label: 'PHP' },
  { id: 'go', label: 'Go (RE2)' },
  { id: 'python', label: 'Python' },
  { id: 'vitest', label: 'Vitest/Jest' },
];

const CRON_TARGETS: Array<{ id: CronExportTarget; label: string }> = [
  { id: 'wrangler', label: 'wrangler.toml' },
  { id: 'github', label: 'GitHub YAML' },
  { id: 'crontab', label: 'crontab' },
  { id: 'croner', label: 'Node (croner)' },
];

export function ExportModal({ open, onClose }: ExportModalProps) {
  const mode = useWorkspaceStore((s) => s.mode);
  const locale = useWorkspaceStore((s) => s.locale);

  const pattern = useRegexStore((s) => s.pattern);
  const flags = useRegexStore((s) => s.flags);
  const parseResult = useRegexStore((s) => s.parseResult);
  const regexTestCases = useRegexStore((s) => s.testCases);

  const cronExpression = useCronStore((s) => s.expression);
  const cronDialect = useCronStore((s) => s.dialect);
  const primaryTimeZone = useCronStore((s) => s.primaryTimeZone);

  const [regexTarget, setRegexTarget] = useState<RegexExportTarget>('typescript');
  const [cronTarget, setCronTarget] = useState<CronExportTarget>('wrangler');
  const [copied, setCopied] = useState(false);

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

  const output =
    mode === 'regex'
      ? exportRegexCode({
          pattern,
          flags,
          ast: parseResult.ok ? parseResult.ast : null,
          testCases: regexTestCases,
          target: regexTarget,
        })
      : exportCronConfig({
          expression: cronExpression,
          dialect: cronDialect,
          primaryTimeZone,
          target: cronTarget,
        });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output.code);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 1600);
    } catch {
      // Fallback: ignore if clipboard is unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-deep/40 flex items-center justify-center p-sm sm:p-lg"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        onClick={(e) => {
          e.stopPropagation();
        }}
        className="w-full max-w-[760px] rounded-sm border border-hairline-strong bg-canvas text-ink flex flex-col max-h-[92vh]"
      >
        <div className="px-md sm:px-lg py-md border-b border-hairline bg-surface-soft flex items-center justify-between gap-md">
          <div>
            <h2 id="export-modal-title" className="text-heading-md font-bold text-ink">
              [+] {locale === 'id' ? 'Ekspor Kode & Konfigurasi' : 'Export Code & Config'}
            </h2>
            <p className="text-caption-md text-mute">
              {mode === 'regex'
                ? locale === 'id'
                  ? 'Cuplikan siap salin untuk pola dan unit test Regex Anda.'
                  : 'Copy-ready snippets for your active Regex pattern and test suite.'
                : locale === 'id'
                  ? 'Konfigurasi deployment dan penjadwalan siap pakai.'
                  : 'Deployment and scheduler configuration snippets.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-mute hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-md sm:p-lg space-y-md overflow-auto">
          <div role="tablist" aria-label="Export target" className="flex flex-wrap gap-xs">
            {mode === 'regex'
              ? REGEX_TARGETS.map((t) => {
                  const active = regexTarget === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setRegexTarget(t.id);
                        setCopied(false);
                      }}
                      className={`h-[32px] px-md rounded-sm border text-caption-md font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-canvas text-ink border-hairline hover:bg-surface-soft'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })
              : CRON_TARGETS.map((t) => {
                  const active = cronTarget === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setCronTarget(t.id);
                        setCopied(false);
                      }}
                      className={`h-[32px] px-md rounded-sm border text-caption-md font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-canvas text-ink border-hairline hover:bg-surface-soft'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
          </div>

          {output.warnings.length > 0 && (
            <div
              role="alert"
              className="p-md rounded-sm border border-warning bg-surface-soft space-y-xs text-caption-md"
            >
              {output.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-sm text-ink">
                  <AlertTriangle className="w-4 h-4 text-warning-active shrink-0 mt-[3px]" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="border border-hairline rounded-sm bg-surface-dark text-on-dark overflow-hidden">
            <div className="px-md py-xs border-b border-surface-dark-elevated bg-surface-dark-elevated flex items-center justify-between">
              <span className="text-caption-md text-on-dark-mute">{output.title}</span>
              <button
                type="button"
                onClick={() => {
                  void handleCopy();
                }}
                className="inline-flex items-center gap-xs px-sm py-[2px] rounded-sm bg-surface-dark text-on-dark border border-hairline-strong hover:bg-ink-deep text-caption-md cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied
                    ? locale === 'id'
                      ? 'Tersalin'
                      : 'Copied'
                    : locale === 'id'
                      ? 'Salin Kode'
                      : 'Copy Code'}
                </span>
              </button>
            </div>
            <pre className="p-lg text-caption-md overflow-x-auto whitespace-pre leading-relaxed">
              <code>{output.code}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

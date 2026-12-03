import { memo } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import type { CronSegmentDescription } from '../../core/cron';
import { useCronStore, useHoverStore, useWorkspaceStore } from '../../store';

const HumanSegmentChip = memo(function HumanSegmentChip({
  seg,
}: {
  seg: CronSegmentDescription;
}) {
  const isHighlighted = useHoverStore((s) => s.activeCronSegment === seg.key);

  return (
    <button
      type="button"
      onMouseEnter={() => {
        useHoverStore.getState().setActiveCronSegment(seg.key, 'segment');
      }}
      onMouseLeave={() => {
        if (
          useHoverStore.getState().source === 'segment' &&
          useHoverStore.getState().activeCronSegment === seg.key
        ) {
          useHoverStore.getState().setActiveCronSegment(null, null);
        }
      }}
      onClick={() => {
        useHoverStore.getState().setActiveCronSegment(seg.key, 'segment');
      }}
      className={`px-sm py-xs rounded-sm border text-left text-caption-md cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
        isHighlighted
          ? 'border-accent bg-accent/10 text-ink'
          : 'border-hairline bg-surface-soft text-body hover:border-hairline-strong'
      }`}
    >
      <span className={`font-bold rt-cron-seg-${seg.key}`}>{seg.raw}</span>{' '}
      <span className="text-mute">({seg.label}):</span>{' '}
      <span className="text-ink">{seg.description}</span>
    </button>
  );
});

export function HumanPreview() {
  const parseResult = useCronStore((s) => s.parseResult);
  const humanized = useCronStore((s) => s.humanized);
  const locale = useWorkspaceStore((s) => s.locale);

  const warnings = parseResult.ok ? parseResult.warnings : [];

  return (
    <section
      aria-label="Human Schedule Explanation"
      className="border border-hairline rounded-sm bg-canvas p-lg space-y-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <span className="text-caption-md font-bold text-mute uppercase">
          [+] {locale === 'id' ? 'Penjelasan Jadwal' : 'Human Schedule'}
        </span>
        {parseResult.ok && (
          <span className="px-sm py-[1px] rounded-sm bg-surface-card text-caption-md text-mute">
            cronstrue · {locale.toUpperCase()}
          </span>
        )}
      </div>

      {parseResult.ok && humanized ? (
        <>
          <p className="text-heading-md font-bold text-ink leading-relaxed">
            “{humanized.summary}”
          </p>

          <div className="flex flex-wrap gap-xs">
            {humanized.segments.map((seg) => (
              <HumanSegmentChip key={seg.key} seg={seg} />
            ))}
          </div>
        </>
      ) : (
        <p className="text-body-md text-danger">
          {!parseResult.ok ? parseResult.error.message : ''}
        </p>
      )}

      {warnings.length > 0 && (
        <div className="space-y-xs pt-xs">
          {warnings.map((w) => {
            const isWarn = w.severity === 'warning';
            return (
              <div
                key={w.code}
                role="alert"
                className={`p-md rounded-sm border flex items-start gap-sm text-caption-md ${
                  isWarn
                    ? 'border-warning bg-surface-soft text-ink'
                    : 'border-accent bg-surface-soft text-ink'
                }`}
              >
                {isWarn ? (
                  <AlertTriangle className="w-4 h-4 text-warning-active shrink-0 mt-[3px]" />
                ) : (
                  <Info className="w-4 h-4 text-accent shrink-0 mt-[3px]" />
                )}
                <div className="space-y-[2px]">
                  <p className="font-bold">
                    {w.title}{' '}
                    <span className="font-normal text-mute">
                      [{w.segments.join(', ')}]
                    </span>
                  </p>
                  <p className="text-body leading-snug">{w.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

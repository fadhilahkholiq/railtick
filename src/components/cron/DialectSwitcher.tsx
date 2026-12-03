import { Lock } from 'lucide-react';
import { CRON_DIALECT_SPECS, type CronDialect } from '../../core/cron';
import { resolveDictionary } from '../../core/i18n';
import { useCronStore, useWorkspaceStore } from '../../store';

const DIALECT_ORDER: CronDialect[] = ['unix', 'cloudflare', 'github', 'quartz'];

function adaptExpressionForDialect(
  expression: string,
  targetDialect: CronDialect,
): string {
  const parts = expression.trim().split(/\s+/).filter(Boolean);
  if (targetDialect === 'quartz') {
    if (parts.length === 5) {
      const min = parts[0] ?? '*';
      const hr = parts[1] ?? '*';
      const dom = parts[2] ?? '*';
      const mon = parts[3] ?? '*';
      const dow = parts[4] ?? '*';
      // Satisfy Quartz '?' rule: keep whichever of DOM/DOW is more specific
      const nextDom = dom === '*' && dow !== '*' ? '?' : dom;
      const nextDow = nextDom === '?' ? dow : '?';
      return `0 ${min} ${hr} ${nextDom} ${mon} ${nextDow}`;
    }
    return expression;
  }

  // Convert 6/7-field Quartz back to 5-field POSIX
  if (parts.length >= 6) {
    const min = parts[1] ?? '*';
    const hr = parts[2] ?? '*';
    const dom = (parts[3] ?? '*').replace(/\?/g, '*').replace(/[LW]/gi, '*');
    const mon = parts[4] ?? '*';
    const dow = (parts[5] ?? '*').replace(/\?/g, '*').replace(/#\d+|L/gi, '*');
    return `${min} ${hr} ${dom || '*'} ${mon} ${dow || '*'}`;
  }
  return expression;
}

export function DialectSwitcher() {
  const dialect = useCronStore((s) => s.dialect);
  const expression = useCronStore((s) => s.expression);
  const parseOk = useCronStore((s) => s.parseResult.ok);
  const setDialect = useCronStore((s) => s.setDialect);
  const setExpression = useCronStore((s) => s.setExpression);
  const locale = useWorkspaceStore((s) => s.locale);

  const dict = resolveDictionary(locale).cron;
  const activeSpec = CRON_DIALECT_SPECS[dialect];
  const activeInfo = dict.dialects[dialect];

  const fieldCount = expression.trim().split(/\s+/).filter(Boolean).length;
  const needsAdapt =
    !parseOk &&
    ((dialect === 'quartz' && fieldCount === 5) ||
      (dialect !== 'quartz' && (fieldCount === 6 || fieldCount === 7)));

  return (
    <div className="space-y-sm">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <div role="radiogroup" aria-label="Cron Dialect" className="flex flex-wrap gap-xs">
          {DIALECT_ORDER.map((id) => {
            const spec = CRON_DIALECT_SPECS[id];
            const info = dict.dialects[id];
            const isActive = dialect === id;

            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => {
                  setDialect(id);
                }}
                className={`inline-flex items-center gap-xs h-[34px] px-md rounded-sm border text-caption-md font-medium cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-canvas text-ink border-hairline hover:bg-surface-soft'
                }`}
              >
                <span>{info.name}</span>
                {spec.requiresUtc && (
                  <Lock
                    className={`w-3 h-3 ${isActive ? 'text-on-dark-mute' : 'text-mute'}`}
                    aria-label="UTC locked"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-xs text-caption-md">
          <span className="px-sm py-[1px] rounded-sm border border-hairline bg-surface-soft text-mute">
            {activeSpec.minFields === activeSpec.maxFields
              ? `${activeSpec.minFields} ${locale === 'id' ? 'kolom' : 'fields'}`
              : `${activeSpec.minFields}–${activeSpec.maxFields} ${locale === 'id' ? 'kolom' : 'fields'}`}
          </span>
          <span className="px-sm py-[1px] rounded-sm border border-hairline bg-surface-soft text-mute">
            {activeSpec.requiresUtc
              ? 'UTC only'
              : activeSpec.allowExtendedTokens
                ? '?, L, W, #'
                : 'POSIX'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-sm text-caption-md text-stone">
        <p>{activeInfo.summary}</p>
        {needsAdapt && (
          <button
            type="button"
            onClick={() => {
              setExpression(adaptExpressionForDialect(expression, dialect));
            }}
            className="px-sm py-[2px] rounded-sm border border-accent text-accent hover:bg-accent hover:text-on-primary text-caption-md font-medium cursor-pointer transition-colors"
          >
            {locale === 'id'
              ? `Sesuaikan format ke ${activeInfo.name}`
              : `Convert expression for ${activeInfo.name}`}
          </button>
        )}
      </div>
    </div>
  );
}

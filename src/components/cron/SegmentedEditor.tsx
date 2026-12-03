import { memo } from 'react';
import type { CronDialect, CronFieldToken, CronSegmentKey } from '../../core/cron';
import { resolveDictionary, type Locale } from '../../core/i18n';
import { useCronStore, useHoverStore, useWorkspaceStore } from '../../store';

interface QuickPickOption {
  labelEn: string;
  labelId: string;
  value: string;
  quartzOnly?: boolean;
}

const SEGMENT_QUICK_PICKS: Record<CronSegmentKey, QuickPickOption[]> = {
  second: [
    { labelEn: 'At :00', labelId: 'Detik :00', value: '0' },
    { labelEn: 'Every sec (*)', labelId: 'Setiap detik (*)', value: '*' },
    { labelEn: 'Every 10s', labelId: 'Setiap 10d', value: '*/10' },
    { labelEn: 'Every 30s', labelId: 'Setiap 30d', value: '*/30' },
  ],
  minute: [
    { labelEn: 'Every min (*)', labelId: 'Setiap menit (*)', value: '*' },
    { labelEn: 'Top of hour (0)', labelId: 'Awal jam (0)', value: '0' },
    { labelEn: 'Every 5 min', labelId: 'Setiap 5 menit', value: '*/5' },
    { labelEn: 'Every 15 min', labelId: 'Setiap 15 menit', value: '*/15' },
    { labelEn: 'Every 30 min', labelId: 'Setiap 30 menit', value: '*/30' },
  ],
  hour: [
    { labelEn: 'Every hour (*)', labelId: 'Setiap jam (*)', value: '*' },
    { labelEn: 'Midnight (0)', labelId: 'Tengah malam (0)', value: '0' },
    { labelEn: '9 AM (9)', labelId: 'Jam 09 (9)', value: '9' },
    { labelEn: 'Work Hours 09–17', labelId: 'Jam Kerja 09–17', value: '9-17' },
    { labelEn: 'Every 4h', labelId: 'Setiap 4 jam', value: '*/4' },
  ],
  dayOfMonth: [
    { labelEn: 'Every day (*)', labelId: 'Setiap hari (*)', value: '*' },
    { labelEn: '1st of month', labelId: 'Tanggal 1', value: '1' },
    { labelEn: '15th of month', labelId: 'Tanggal 15', value: '15' },
    { labelEn: '1st & 15th', labelId: 'Tgl 1 & 15', value: '1,15' },
    { labelEn: 'Unspecified (?)', labelId: 'Tidak ditentukan (?)', value: '?', quartzOnly: true },
    { labelEn: 'Last Day (L)', labelId: 'Hari Terakhir (L)', value: 'L', quartzOnly: true },
    { labelEn: 'Last Weekday (LW)', labelId: 'Hari Kerja Akhir (LW)', value: 'LW', quartzOnly: true },
    { labelEn: 'Nearest Weekday (15W)', labelId: 'Hari Kerja Terdekat (15W)', value: '15W', quartzOnly: true },
  ],
  month: [
    { labelEn: 'Every month (*)', labelId: 'Setiap bulan (*)', value: '*' },
    { labelEn: 'January (1)', labelId: 'Januari (1)', value: '1' },
    { labelEn: 'Quarterly (*/3)', labelId: 'Triwulan (*/3)', value: '*/3' },
    { labelEn: 'Jan & Jul (1,7)', labelId: 'Jan & Jul (1,7)', value: '1,7' },
    { labelEn: 'Q1 (JAN-MAR)', labelId: 'Kuartal 1 (JAN-MAR)', value: 'JAN-MAR' },
  ],
  dayOfWeek: [
    { labelEn: 'Every day (*)', labelId: 'Setiap hari (*)', value: '*' },
    { labelEn: 'Weekdays Mon–Fri', labelId: 'Hari Kerja Sen–Jum', value: '1-5' },
    { labelEn: 'Weekends (0,6)', labelId: 'Akhir Pekan (0,6)', value: '0,6' },
    { labelEn: 'Mondays (1)', labelId: 'Setiap Senin (1)', value: '1' },
    { labelEn: 'Unspecified (?)', labelId: 'Tidak ditentukan (?)', value: '?', quartzOnly: true },
    { labelEn: '2nd Monday (MON#2)', labelId: 'Senin ke-2 (MON#2)', value: 'MON#2', quartzOnly: true },
    { labelEn: 'Last Friday (FRIL)', labelId: 'Jumat Terakhir (FRIL)', value: 'FRIL', quartzOnly: true },
  ],
  year: [
    { labelEn: 'Every year (*)', labelId: 'Setiap tahun (*)', value: '*' },
    { labelEn: '2026', labelId: '2026', value: '2026' },
    { labelEn: '2028 (Leap)', labelId: '2028 (Kabisat)', value: '2028' },
    { labelEn: '2026–2030', labelId: '2026–2030', value: '2026-2030' },
  ],
};

function replaceTokenValue(
  expression: string,
  tokens: CronFieldToken[],
  targetKey: CronSegmentKey,
  nextValue: string,
): string {
  const tok = tokens.find((t) => t.key === targetKey);
  if (!tok) {
    return expression;
  }
  const safeVal = nextValue.replace(/\s+/g, '');
  const before = expression.slice(0, tok.range[0]);
  const after = expression.slice(tok.range[1]);
  return `${before}${safeVal || '*'}${after}`;
}

const SegmentCard = memo(function SegmentCard({
  token,
  label,
  onReplace,
}: {
  token: CronFieldToken;
  label: string;
  onReplace: (key: CronSegmentKey, value: string) => void;
}) {
  const isActive = useHoverStore((s) => s.activeCronSegment === token.key);

  return (
    <div
      data-segment-key={token.key}
      onMouseEnter={() => {
        useHoverStore.getState().setActiveCronSegment(token.key, 'segment');
      }}
      onMouseLeave={() => {
        if (
          useHoverStore.getState().source === 'segment' &&
          useHoverStore.getState().activeCronSegment === token.key
        ) {
          useHoverStore.getState().setActiveCronSegment(null, null);
        }
      }}
      onClick={() => {
        useHoverStore.getState().setActiveCronSegment(token.key, 'segment');
      }}
      className={`p-sm rounded-sm border transition-colors cursor-pointer space-y-xs ${
        isActive
          ? 'border-accent bg-canvas outline-1 outline-accent'
          : 'border-hairline bg-surface-soft hover:border-hairline-strong'
      }`}
    >
      <div className="flex items-center justify-between gap-xs">
        <span className="text-caption-md font-bold text-mute truncate">{label}</span>
        <span className={`text-[11px] font-bold rt-cron-seg-${token.key}`}>#{token.index + 1}</span>
      </div>
      <input
        type="text"
        value={token.raw}
        aria-label={`${label} segment value`}
        onFocus={() => {
          useHoverStore.getState().setActiveCronSegment(token.key, 'segment');
        }}
        onChange={(e) => {
          onReplace(token.key, e.target.value);
        }}
        className={`w-full h-[34px] px-sm rounded-sm border border-hairline bg-canvas text-body-md font-bold text-center outline-none focus:border-ink rt-cron-seg-${token.key}`}
      />
    </div>
  );
});

function getAvailableQuickPicks(
  key: CronSegmentKey,
  dialect: CronDialect,
): QuickPickOption[] {
  const options = SEGMENT_QUICK_PICKS[key];
  return options.filter((opt) => !opt.quartzOnly || dialect === 'quartz');
}

export function SegmentedEditor() {
  const expression = useCronStore((s) => s.expression);
  const dialect = useCronStore((s) => s.dialect);
  const tokens = useCronStore((s) => s.parseResult.tokens);
  const setExpression = useCronStore((s) => s.setExpression);
  const locale: Locale = useWorkspaceStore((s) => s.locale);
  const activeCronSegment = useHoverStore((s) => s.activeCronSegment);

  const dict = resolveDictionary(locale).cron;

  const focusedSegment: CronSegmentKey =
    activeCronSegment && tokens.some((t) => t.key === activeCronSegment)
      ? activeCronSegment
      : (tokens[0]?.key ?? 'minute');

  const handleReplace = (key: CronSegmentKey, value: string) => {
    setExpression(replaceTokenValue(expression, tokens, key, value));
  };

  const hasYear = tokens.some((t) => t.key === 'year');

  const toggleQuartzYear = () => {
    if (dialect !== 'quartz') return;
    if (hasYear) {
      const sixTokens = tokens.filter((t) => t.key !== 'year').map((t) => t.raw);
      setExpression(sixTokens.join(' '));
    } else if (tokens.length === 6) {
      setExpression(`${expression.trim()} *`);
      useHoverStore.getState().setActiveCronSegment('year', 'segment');
    }
  };

  const quickPicks = getAvailableQuickPicks(focusedSegment, dialect);

  return (
    <div className="space-y-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <span className="text-caption-md font-medium text-mute">
          {locale === 'id' ? 'Editor Segmen Interaktif' : 'Segmented Field Editor'}
        </span>
        {dialect === 'quartz' && (tokens.length === 6 || tokens.length === 7) && (
          <button
            type="button"
            onClick={toggleQuartzYear}
            className="px-sm py-[1px] rounded-sm border border-hairline bg-canvas hover:bg-surface-soft text-caption-md text-ink cursor-pointer"
          >
            {hasYear
              ? locale === 'id'
                ? '[-] Hapus Kolom Tahun'
                : '[-] Remove Year Field'
              : locale === 'id'
                ? '[+] Tambah Kolom Tahun'
                : '[+] Add Year Field'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-sm">
        {tokens.map((tok) => (
          <SegmentCard
            key={`${tok.key}-${tok.index}`}
            token={tok}
            label={dict.segments[tok.key].label}
            onReplace={handleReplace}
          />
        ))}
      </div>

      {tokens.length > 0 && (
        <div className="p-md rounded-sm border border-hairline bg-surface-soft space-y-xs">
          <div className="flex flex-wrap items-center justify-between gap-sm">
            <span className="text-caption-md font-bold text-ink">
              {dict.segments[focusedSegment].label} —{' '}
              <span className="font-normal text-mute">
                {dict.segments[focusedSegment].description}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap gap-xs pt-xs">
            {quickPicks.map((opt) => {
              const currentRaw = tokens.find((t) => t.key === focusedSegment)?.raw;
              const selected = currentRaw === opt.value;
              return (
                <button
                  key={`${focusedSegment}-${opt.value}`}
                  type="button"
                  onClick={() => {
                    handleReplace(focusedSegment, opt.value);
                  }}
                  className={`px-sm py-[2px] rounded-sm border text-caption-md cursor-pointer transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-canvas text-ink border-hairline hover:border-ink'
                  }`}
                >
                  {locale === 'id' ? opt.labelId : opt.labelEn}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

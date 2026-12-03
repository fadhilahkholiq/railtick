import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HeatmapDay } from '../../core/cron';
import { useCronStore, useWorkspaceStore } from '../../store';

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getIntensityClasses(runCount: number, isCurrentMonth: boolean): string {
  if (!isCurrentMonth) {
    return 'bg-surface-soft text-ash border-hairline opacity-50';
  }
  if (runCount === 0) {
    return 'bg-canvas text-mute border-hairline hover:border-hairline-strong';
  }
  if (runCount === 1) {
    return 'bg-accent/12 text-ink border-accent/40 hover:border-accent';
  }
  if (runCount <= 12) {
    return 'bg-accent/25 text-ink border-accent/60 hover:border-accent';
  }
  if (runCount <= 48) {
    return 'bg-accent/45 text-ink border-accent hover:border-ink';
  }
  return 'bg-primary text-on-primary border-primary hover:bg-ink-deep';
}

export function CalendarHeatmap() {
  const heatmap = useCronStore((s) => s.heatmap);
  const heatmapYear = useCronStore((s) => s.heatmapYear);
  const heatmapMonth = useCronStore((s) => s.heatmapMonth);
  const primaryTimeZone = useCronStore((s) => s.primaryTimeZone);
  const parseResult = useCronStore((s) => s.parseResult);
  const warnings = parseResult.ok ? parseResult.warnings : [];
  const setHeatmapMonth = useCronStore((s) => s.setHeatmapMonth);
  const locale = useWorkspaceStore((s) => s.locale);

  const [inspectedDay, setInspectedDay] = useState<HeatmapDay | null>(null);

  const monthTitle = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(heatmapYear, heatmapMonth - 1, 1)));

  const handlePrevMonth = () => {
    setInspectedDay(null);
    if (heatmapMonth === 1) {
      setHeatmapMonth(heatmapYear - 1, 12);
    } else {
      setHeatmapMonth(heatmapYear, heatmapMonth - 1);
    }
  };

  const handleNextMonth = () => {
    setInspectedDay(null);
    if (heatmapMonth === 12) {
      setHeatmapMonth(heatmapYear + 1, 1);
    } else {
      setHeatmapMonth(heatmapYear, heatmapMonth + 1);
    }
  };

  const weekdayHeaders = locale === 'id' ? WEEKDAYS_ID : WEEKDAYS_EN;
  const hasOrTrap = warnings.some((w) => w.code === 'DOM_DOW_OR_TRAP');

  return (
    <section
      aria-label="Monthly Execution Heatmap"
      className="border border-hairline rounded-sm bg-canvas flex flex-col"
    >
      <div className="px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
        <div className="space-y-[1px]">
          <span className="text-heading-md font-bold text-ink">
            [+] {locale === 'id' ? 'Heatmap Bulanan' : 'Calendar Heatmap'}
          </span>
          <p className="text-caption-md text-mute">
            {primaryTimeZone} ·{' '}
            {heatmap
              ? `${heatmap.totalRunsInMonth}${heatmap.hasCappedDays ? '+' : ''} ${
                  locale === 'id' ? 'eksekusi' : 'runs'
                }`
              : '—'}
          </p>
        </div>

        <div className="flex items-center gap-xs">
          <button
            type="button"
            aria-label="Previous month"
            onClick={handlePrevMonth}
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-ink cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-caption-md font-bold text-ink min-w-[136px] text-center">
            {monthTitle}
          </span>
          <button
            type="button"
            aria-label="Next month"
            onClick={handleNextMonth}
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-ink cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-md sm:p-lg space-y-md">
        {hasOrTrap && (
          <p className="px-sm py-xs rounded-sm border border-warning bg-surface-soft text-caption-md text-ink">
            [~]{' '}
            {locale === 'id'
              ? 'Perhatikan sel yang menyala: kedua kondisi Tanggal dan Hari aktif (OR).'
              : 'Notice the highlighted cells: both Day-of-Month and Day-of-Week days are firing (OR logic).'}
          </p>
        )}

        {heatmap ? (
          <div className="space-y-xs">
            <div className="grid grid-cols-7 gap-xs text-center text-caption-md text-mute font-bold">
              {weekdayHeaders.map((day) => (
                <div key={day} className="py-[2px]">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-xs">
              {heatmap.days.map((day) => {
                const isInspected = inspectedDay?.date === day.date;
                const intensity = getIntensityClasses(day.runCount, day.isCurrentMonth);

                return (
                  <button
                    key={day.date}
                    type="button"
                    data-heatmap-date={day.date}
                    onMouseEnter={() => {
                      if (day.isCurrentMonth && day.runCount > 0) {
                        setInspectedDay(day);
                      }
                    }}
                    onClick={() => {
                      setInspectedDay(day);
                    }}
                    className={`h-[44px] p-xs rounded-sm border flex flex-col items-center justify-between text-caption-md cursor-pointer transition-colors ${intensity} ${
                      isInspected ? 'outline-2 outline-accent' : ''
                    }`}
                  >
                    <span className="leading-none font-bold">{day.dayOfMonth}</span>
                    {day.isCurrentMonth && day.runCount > 0 ? (
                      <span className="text-[10px] leading-none">
                        {day.runCount}
                        {day.isCapped ? '+' : ''}
                      </span>
                    ) : (
                      <span className="text-[10px] leading-none opacity-40">·</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-caption-md text-mute">
            {locale === 'id' ? 'Tidak ada data kalender.' : 'No calendar data available.'}
          </p>
        )}

        {inspectedDay && (
          <div className="p-md rounded-sm border border-hairline bg-surface-soft space-y-xs text-caption-md">
            <div className="flex items-center justify-between">
              <span className="font-bold text-ink">{inspectedDay.date}</span>
              <span className="text-mute">
                {inspectedDay.runCount}
                {inspectedDay.isCapped ? '+' : ''}{' '}
                {locale === 'id' ? 'eksekusi' : 'runs'}
              </span>
            </div>
            {inspectedDay.sampleTimes.length > 0 ? (
              <div className="flex flex-wrap gap-xs">
                {inspectedDay.sampleTimes.map((time, idx) => (
                  <code
                    key={`${inspectedDay.date}-${time}-${idx}`}
                    className="px-sm py-[1px] rounded-sm border border-hairline bg-canvas text-ink"
                  >
                    {time}
                  </code>
                ))}
                {inspectedDay.runCount > inspectedDay.sampleTimes.length && (
                  <span className="text-ash">…</span>
                )}
              </div>
            ) : (
              <p className="text-mute">
                {locale === 'id' ? 'Tidak ada eksekusi pada tanggal ini.' : 'No runs scheduled on this date.'}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

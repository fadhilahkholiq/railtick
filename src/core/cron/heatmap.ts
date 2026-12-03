import { createCronInstance } from './simulator';
import type { CalendarHeatmapMatrix, CronDialect, HeatmapDay } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
  const date = new Date(utcMs);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      values[part.type] = Number(part.value);
    }
  }

  const y = values['year'] ?? date.getUTCFullYear();
  const m = values['month'] ?? date.getUTCMonth() + 1;
  const d = values['day'] ?? date.getUTCDate();
  const rawHour = values['hour'] ?? 0;
  const h = rawHour === 24 ? 0 : rawHour;
  const min = values['minute'] ?? 0;
  const s = values['second'] ?? 0;

  const asUtc = Date.UTC(y, m - 1, d, h, min, s);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Resolves the exact UTC timestamp corresponding to wall-clock midnight (00:00:00)
 * on `(year, month, day)` in `timeZone`.
 */
function zonedMidnightToUtcMs(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): number {
  const approxUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(approxUtc, timeZone);
  const candidate = approxUtc - offset1;
  const offset2 = getTimeZoneOffsetMs(candidate, timeZone);
  return approxUtc - offset2;
}

function extractZonedDateAndTime(
  date: Date,
  formatter: Intl.DateTimeFormat,
  includeSeconds: boolean,
): { dateKey: string; timeLabel: string } {
  const parts = formatter.formatToParts(date);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const yr = map['year'] ?? '0000';
  const mo = map['month'] ?? '01';
  const da = map['day'] ?? '01';
  const hr = map['hour'] === '24' ? '00' : (map['hour'] ?? '00');
  const mi = map['minute'] ?? '00';
  const se = map['second'] ?? '00';

  return {
    dateKey: `${yr}-${mo}-${da}`,
    timeLabel: includeSeconds ? `${hr}:${mi}:${se}` : `${hr}:${mi}`,
  };
}

export interface CalendarHeatmapOptions {
  expression: string;
  dialect: CronDialect;
  /** 4-digit calendar year (e.g. 2028) */
  year: number;
  /** 1-based month number (1 = January, 12 = December) */
  month: number;
  timezone: string;
  maxRunsPerDay?: number;
  maxSampleTimes?: number;
}

export function generateCalendarHeatmap(
  options: CalendarHeatmapOptions,
): CalendarHeatmapMatrix {
  const {
    expression,
    dialect,
    year,
    month,
    timezone,
    maxRunsPerDay = 300,
    maxSampleTimes = 6,
  } = options;

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0 = Sun
  const totalCells = firstDayWeekday + daysInMonth > 35 ? 42 : 35;

  const monthStartMs = zonedMidnightToUtcMs(year, month, 1, timezone);
  const nextMonthYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const monthEndExclusiveMs = zonedMidnightToUtcMs(nextMonthYear, nextMonth, 1, timezone);

  const cron = createCronInstance(expression, dialect, timezone);
  const includeSeconds = dialect === 'quartz';
  const cellFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const dayStats = new Map<
    string,
    { runCount: number; isCapped: boolean; sampleTimes: string[] }
  >();

  // Precompute day boundaries inside the month so capping a day jumps straight to next day
  const dayStartMsList: Array<{ dateKey: string; startMs: number; endMs: number }> = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const startMs = zonedMidnightToUtcMs(year, month, d, timezone);
    const endMs =
      d < daysInMonth
        ? zonedMidnightToUtcMs(year, month, d + 1, timezone)
        : monthEndExclusiveMs;
    dayStartMsList.push({
      dateKey: formatDateKey(year, month, d),
      startMs,
      endMs,
    });
  }

  let cursor = new Date(monthStartMs - 1000);
  let currentDayIdx = 0;

  while (currentDayIdx < dayStartMsList.length) {
    const nextRun = cron.nextRun(cursor);
    if (!nextRun) {
      break;
    }
    const nextMs = nextRun.getTime();
    if (nextMs >= monthEndExclusiveMs) {
      break;
    }

    while (
      currentDayIdx < dayStartMsList.length &&
      nextMs >= (dayStartMsList[currentDayIdx]?.endMs ?? Infinity)
    ) {
      currentDayIdx += 1;
    }
    const dayBucket = dayStartMsList[currentDayIdx];
    if (!dayBucket) {
      break;
    }

    const { dateKey, timeLabel } = extractZonedDateAndTime(nextRun, cellFormatter, includeSeconds);
    const existing = dayStats.get(dateKey) ?? {
      runCount: 0,
      isCapped: false,
      sampleTimes: [],
    };

    if (existing.runCount >= maxRunsPerDay) {
      existing.isCapped = true;
      dayStats.set(dateKey, existing);
      // Skip directly to 1 second before the end of this day to keep O(days * cap) fast
      cursor = new Date(dayBucket.endMs - 1000);
      currentDayIdx += 1;
      continue;
    }

    existing.runCount += 1;
    if (existing.sampleTimes.length < maxSampleTimes) {
      existing.sampleTimes.push(timeLabel);
    }
    dayStats.set(dateKey, existing);
    cursor = nextRun;
  }

  let totalRunsInMonth = 0;
  let hasCappedDays = false;
  const days: HeatmapDay[] = [];

  for (let cellIdx = 0; cellIdx < totalCells; cellIdx += 1) {
    const dayOffset = cellIdx - firstDayWeekday;
    const cellDate = new Date(Date.UTC(year, month - 1, 1 + dayOffset));
    const cellYear = cellDate.getUTCFullYear();
    const cellMonth = cellDate.getUTCMonth() + 1;
    const cellDay = cellDate.getUTCDate();
    const dateKey = formatDateKey(cellYear, cellMonth, cellDay);
    const isCurrentMonth = cellYear === year && cellMonth === month;

    const stats = isCurrentMonth ? dayStats.get(dateKey) : undefined;
    const runCount = stats?.runCount ?? 0;
    const isCapped = stats?.isCapped ?? false;

    if (isCurrentMonth) {
      totalRunsInMonth += runCount;
      if (isCapped) {
        hasCappedDays = true;
      }
    }

    days.push({
      date: dateKey,
      dayOfMonth: cellDay,
      isCurrentMonth,
      runCount,
      isCapped,
      sampleTimes: stats?.sampleTimes ?? [],
    });
  }

  return {
    year,
    month,
    timezone,
    totalRunsInMonth,
    hasCappedDays,
    days,
  };
}

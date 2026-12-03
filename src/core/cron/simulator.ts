import { Cron, type CronMode } from 'croner';
import { resolveDictionary, type Locale } from '../i18n';
import type { CronDialect, SimRun } from './types';

export function getCronModeForDialect(
  dialect: CronDialect,
  fieldCount?: number,
): CronMode {
  if (dialect !== 'quartz') {
    return '5-part';
  }
  if (fieldCount === 6) {
    return '6-part';
  }
  if (fieldCount === 7) {
    return '7-part';
  }
  return '6-or-7-parts';
}

export function createCronInstance(
  expression: string,
  dialect: CronDialect,
  timezone: string,
): Cron {
  const trimmed = expression.trim();
  const fieldCount = trimmed.length > 0 ? trimmed.split(/\s+/).length : undefined;
  const mode = getCronModeForDialect(dialect, fieldCount);
  return new Cron(trimmed, {
    timezone,
    paused: true,
    mode,
    domAndDow: false,
  });
}

export function formatInTimezone(
  date: Date,
  timeZone: string,
  locale: Locale = 'en',
  includeSeconds = false,
): string {
  const intlLocale = locale === 'id' ? 'id-ID' : 'en-GB';
  const formatter = new Intl.DateTimeFormat(intlLocale, {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  });
  return formatter.format(date);
}

export function formatRelativeTime(
  targetDate: Date,
  baseDate: Date,
  locale: Locale = 'en',
): string {
  const dict = resolveDictionary(locale).cron.relativeTime;
  const diffMs = targetDate.getTime() - baseDate.getTime();
  const absSeconds = Math.floor(Math.abs(diffMs) / 1000);

  if (absSeconds === 0) {
    return dict.now;
  }

  const days = Math.floor(absSeconds / 86400);
  const hours = Math.floor((absSeconds % 86400) / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  const seconds = absSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(dict.days(days));
  if (hours > 0) parts.push(dict.hours(hours));
  if (minutes > 0) parts.push(dict.minutes(minutes));
  if (seconds > 0 && days === 0) parts.push(dict.seconds(seconds));

  const formatted = parts.slice(0, 3).join(' ') || dict.seconds(0);
  return diffMs >= 0 ? dict.inPrefix(formatted) : dict.agoSuffix(formatted);
}

export interface SimulateCronOptions {
  expression: string;
  dialect: CronDialect;
  primaryTimeZone: string;
  secondaryTimeZone: string;
  baseDate?: Date;
  count?: number;
  locale?: Locale;
}

export interface SimulateCronOutput {
  nextRuns: SimRun[];
  previousRuns: SimRun[];
}

export function simulateCronRuns(options: SimulateCronOptions): SimulateCronOutput {
  const {
    expression,
    dialect,
    primaryTimeZone,
    secondaryTimeZone,
    baseDate = new Date(),
    count = 10,
    locale = 'en',
  } = options;

  const cron = createCronInstance(expression, dialect, primaryTimeZone);
  const includeSeconds = dialect === 'quartz';

  const toSimRun = (runDate: Date): SimRun => ({
    timestamp: runDate.getTime(),
    isoUtc: runDate.toISOString(),
    primaryFormatted: formatInTimezone(runDate, primaryTimeZone, locale, includeSeconds),
    secondaryFormatted: formatInTimezone(runDate, secondaryTimeZone, locale, includeSeconds),
    primaryTimeZone,
    secondaryTimeZone,
    relativeLabel: formatRelativeTime(runDate, baseDate, locale),
  });

  const nextDates = count > 0 ? cron.nextRuns(count, baseDate) : [];
  const prevDates = count > 0 ? cron.previousRuns(count, baseDate) : [];

  return {
    nextRuns: nextDates.map(toSimRun),
    previousRuns: prevDates.map(toSimRun),
  };
}

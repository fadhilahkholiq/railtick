import cronstrue from 'cronstrue/i18n';
import { resolveDictionary, type CronDictionary, type Locale } from '../i18n';
import type {
  CronDialect,
  CronFieldToken,
  CronHumanizedResult,
  CronSegmentDescription,
  CronSegmentKey,
} from './types';

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAY_NAMES_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const WEEKDAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

const MONTH_CODE_MAP: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

const WEEKDAY_CODE_MAP: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

function formatFieldValue(
  rawValue: string,
  key: CronSegmentKey,
  locale: Locale,
): string {
  const upper = rawValue.toUpperCase();
  if (key === 'month') {
    const num = MONTH_CODE_MAP[upper] ?? (/^\d+$/.test(rawValue) ? Number(rawValue) : null);
    if (num !== null && num >= 1 && num <= 12) {
      const names = locale === 'id' ? MONTH_NAMES_ID : MONTH_NAMES_EN;
      return names[num - 1] ?? rawValue;
    }
  }
  if (key === 'dayOfWeek') {
    const num = WEEKDAY_CODE_MAP[upper] ?? (/^\d+$/.test(rawValue) ? Number(rawValue) : null);
    if (num !== null && num >= 0 && num <= 7) {
      const names = locale === 'id' ? WEEKDAY_NAMES_ID : WEEKDAY_NAMES_EN;
      return names[num] ?? rawValue;
    }
  }
  return rawValue;
}

function describeSinglePart(
  part: string,
  key: CronSegmentKey,
  dict: CronDictionary,
  locale: Locale,
): string {
  const upper = part.toUpperCase();
  const unit = dict.segments[key].label;

  if (part === '*') {
    return dict.segmentTokens.every(unit);
  }
  if (part === '?') {
    return dict.segmentTokens.unspecified;
  }
  if (key === 'dayOfMonth') {
    if (upper === 'L') return dict.segmentTokens.lastDayOfMonth;
    if (upper === 'LW') return dict.segmentTokens.lastWeekdayOfMonth;
    const wMatch = /^(\d+)W$/.exec(upper);
    if (wMatch && wMatch[1]) {
      return dict.segmentTokens.nearestWeekday(Number(wMatch[1]));
    }
  }
  if (key === 'dayOfWeek') {
    if (upper === 'L') return dict.segmentTokens.lastSpecificWeekday(formatFieldValue('6', 'dayOfWeek', locale));
    const lMatch = /^([0-7]|SUN|MON|TUE|WED|THU|FRI|SAT)L$/.exec(upper);
    if (lMatch && lMatch[1]) {
      return dict.segmentTokens.lastSpecificWeekday(formatFieldValue(lMatch[1], 'dayOfWeek', locale));
    }
    const nthMatch = /^([0-7]|SUN|MON|TUE|WED|THU|FRI|SAT)#([1-5])$/.exec(upper);
    if (nthMatch && nthMatch[1] && nthMatch[2]) {
      return dict.segmentTokens.nthWeekday(
        formatFieldValue(nthMatch[1], 'dayOfWeek', locale),
        Number(nthMatch[2]),
      );
    }
  }

  const slashIdx = part.indexOf('/');
  if (slashIdx !== -1) {
    const base = part.slice(0, slashIdx);
    const step = Number(part.slice(slashIdx + 1));
    if (base === '*') {
      return dict.segmentTokens.stepFromStart(step, unit);
    }
    const dashIdx = base.indexOf('-');
    if (dashIdx !== -1) {
      const start = formatFieldValue(base.slice(0, dashIdx), key, locale);
      const end = formatFieldValue(base.slice(dashIdx + 1), key, locale);
      return dict.segmentTokens.stepInRange(step, start, end);
    }
  }

  const dashIdx = part.indexOf('-');
  if (dashIdx !== -1) {
    const start = formatFieldValue(part.slice(0, dashIdx), key, locale);
    const end = formatFieldValue(part.slice(dashIdx + 1), key, locale);
    return dict.segmentTokens.range(start, end);
  }

  return dict.segmentTokens.exact(formatFieldValue(part, key, locale));
}

export function describeCronSegment(
  token: CronFieldToken,
  locale: Locale = 'en',
): CronSegmentDescription {
  const dict = resolveDictionary(locale).cron;
  const parts = token.raw.split(',');
  const description =
    parts.length > 1
      ? dict.segmentTokens.list(
          parts.map((p) =>
            p.includes('-') || p.includes('/')
              ? describeSinglePart(p, token.key, dict, locale)
              : formatFieldValue(p, token.key, locale),
          ),
        )
      : describeSinglePart(token.raw, token.key, dict, locale);

  return {
    key: token.key,
    label: dict.segments[token.key].label,
    raw: token.raw,
    description,
    range: token.range,
  };
}

function getCronstrueToString(): typeof cronstrue.toString {
  if (typeof cronstrue.toString === 'function') {
    return cronstrue.toString.bind(cronstrue);
  }
  const maybeDefault = (cronstrue as unknown as { default?: { toString?: typeof cronstrue.toString } }).default;
  if (maybeDefault && typeof maybeDefault.toString === 'function') {
    return maybeDefault.toString.bind(maybeDefault);
  }
  throw new Error('cronstrue/i18n toString export is unavailable.');
}

export function humanizeCronExpression(
  tokens: CronFieldToken[],
  dialect: CronDialect,
  locale: Locale = 'en',
): CronHumanizedResult {
  const normalized = tokens.map((t) => t.raw).join(' ');
  const toStringFn = getCronstrueToString();
  const segments = tokens.map((tok) => describeCronSegment(tok, locale));

  try {
    const summary = toStringFn(normalized, {
      locale,
      use24HourTimeFormat: true,
      dayOfWeekStartIndexZero: true,
      logicalAndDayFields: dialect === 'quartz',
      throwExceptionOnParseError: true,
    });
    return { summary, segments };
  } catch {
    const fallback = segments.map((s) => `${s.label}: ${s.description}`).join(' · ');
    return { summary: fallback, segments };
  }
}

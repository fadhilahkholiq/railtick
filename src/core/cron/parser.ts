import { CronPattern } from 'croner';
import { resolveDictionary, type Locale } from '../i18n';
import { CRON_DIALECT_SPECS, MONTH_ALIASES, validateCronTokens } from './dialects';
import type {
  CronDialect,
  CronFieldToken,
  CronParseResult,
  CronSegmentKey,
  CronWarning,
} from './types';

const FIVE_FIELD_SEGMENTS: readonly CronSegmentKey[] = [
  'minute',
  'hour',
  'dayOfMonth',
  'month',
  'dayOfWeek',
];

const SIX_FIELD_SEGMENTS: readonly CronSegmentKey[] = [
  'second',
  'minute',
  'hour',
  'dayOfMonth',
  'month',
  'dayOfWeek',
];

const SEVEN_FIELD_SEGMENTS: readonly CronSegmentKey[] = [
  'second',
  'minute',
  'hour',
  'dayOfMonth',
  'month',
  'dayOfWeek',
  'year',
];

function getSegmentKeysForCount(
  count: number,
  dialect: CronDialect,
): readonly CronSegmentKey[] {
  if (dialect === 'quartz') {
    if (count <= 6) {
      return SIX_FIELD_SEGMENTS;
    }
    return SEVEN_FIELD_SEGMENTS;
  }
  return FIVE_FIELD_SEGMENTS;
}

export function tokenizeCronExpression(
  expression: string,
  dialect: CronDialect,
): CronFieldToken[] {
  const rawTokens: Array<{ raw: string; start: number; end: number }> = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(expression)) !== null) {
    rawTokens.push({
      raw: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  const keys = getSegmentKeysForCount(rawTokens.length, dialect);
  return rawTokens.map((tok, index) => ({
    key: keys[index] ?? 'year',
    raw: tok.raw,
    range: [tok.start, tok.end],
    index,
  }));
}

function parseExplicitMonths(raw: string): number[] | null {
  if (raw === '*' || raw.includes('/') || raw.includes('-')) {
    return null;
  }
  const months: number[] = [];
  for (const part of raw.split(',')) {
    const upper = part.toUpperCase();
    if (upper in MONTH_ALIASES) {
      const m = MONTH_ALIASES[upper];
      if (m !== undefined) months.push(m);
    } else if (/^\d+$/.test(part)) {
      months.push(Number(part));
    } else {
      return null;
    }
  }
  return months;
}

function parseExplicitDays(raw: string): number[] | null {
  if (raw === '*' || raw === '?' || /[LW#/-]/i.test(raw)) {
    return null;
  }
  const days: number[] = [];
  for (const part of raw.split(',')) {
    if (/^\d+$/.test(part)) {
      days.push(Number(part));
    } else {
      return null;
    }
  }
  return days;
}

function maxDaysForMonth(month: number): number {
  switch (month) {
    case 2:
      return 29;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function isFasterThanFiveMinutes(minuteRaw: string): boolean {
  if (minuteRaw === '*' || minuteRaw === '*/1') {
    return true;
  }
  const stepMatch = /^\*\/(\d+)$/.exec(minuteRaw);
  if (stepMatch && stepMatch[1]) {
    const step = Number(stepMatch[1]);
    return step >= 1 && step < 5;
  }
  const parts = minuteRaw.split(',');
  if (parts.length > 12) {
    return true;
  }
  const numericValues = parts
    .filter((p) => /^\d+$/.test(p))
    .map((p) => Number(p))
    .sort((a, b) => a - b);
  for (let i = 1; i < numericValues.length; i += 1) {
    const prev = numericValues[i - 1];
    const curr = numericValues[i];
    if (prev !== undefined && curr !== undefined && curr - prev < 5) {
      return true;
    }
  }
  return false;
}

export function detectCronWarnings(
  tokens: CronFieldToken[],
  dialect: CronDialect,
  locale: Locale = 'en',
): CronWarning[] {
  const dict = resolveDictionary(locale).cron;
  const warnings: CronWarning[] = [];

  const secondTok = tokens.find((t) => t.key === 'second');
  const minuteTok = tokens.find((t) => t.key === 'minute');
  const hourTok = tokens.find((t) => t.key === 'hour');
  const domTok = tokens.find((t) => t.key === 'dayOfMonth');
  const monthTok = tokens.find((t) => t.key === 'month');
  const dowTok = tokens.find((t) => t.key === 'dayOfWeek');

  // 1. Classic DOM + DOW "OR" trap in Unix, Cloudflare, GitHub
  if (dialect !== 'quartz' && domTok && dowTok) {
    if (domTok.raw !== '*' && dowTok.raw !== '*') {
      warnings.push({
        code: 'DOM_DOW_OR_TRAP',
        severity: 'warning',
        title: dict.warnings.domDowOrTrap.title,
        message: dict.warnings.domDowOrTrap.message,
        segments: ['dayOfMonth', 'dayOfWeek'],
      });
    }
  }

  // 2. Impossible calendar dates & Feb 29 leap-day alert
  if (domTok && monthTok) {
    const months = parseExplicitMonths(monthTok.raw);
    const days = parseExplicitDays(domTok.raw);
    if (months && days && months.length > 0 && days.length > 0) {
      const anyPossible = months.some((m) => days.some((d) => d <= maxDaysForMonth(m)));
      if (!anyPossible) {
        const firstMonth = months[0] ?? 2;
        const firstDay = days[0] ?? 31;
        warnings.push({
          code: 'IMPOSSIBLE_DATE',
          severity: 'warning',
          title: dict.warnings.impossibleDate.title,
          message: dict.warnings.impossibleDate.message(firstMonth, firstDay),
          segments: ['dayOfMonth', 'month'],
        });
      } else if (months.every((m) => m === 2) && days.every((d) => d === 29)) {
        warnings.push({
          code: 'LEAP_DAY_ONLY',
          severity: 'info',
          title: dict.warnings.leapDayOnly.title,
          message: dict.warnings.leapDayOnly.message,
          segments: ['dayOfMonth', 'month'],
        });
      }
    }
  }

  // 3. High-frequency warnings
  if (secondTok && secondTok.raw === '*') {
    warnings.push({
      code: 'HIGH_FREQUENCY_SECOND',
      severity: 'warning',
      title: dict.warnings.highFrequencySecond.title,
      message: dict.warnings.highFrequencySecond.message,
      segments: ['second'],
    });
  } else if (minuteTok && minuteTok.raw === '*' && (!hourTok || hourTok.raw === '*')) {
    warnings.push({
      code: 'HIGH_FREQUENCY_MINUTE',
      severity: 'info',
      title: dict.warnings.highFrequencyMinute.title,
      message: dict.warnings.highFrequencyMinute.message,
      segments: ['minute'],
    });
  }

  // 4. GitHub Actions shortest practical interval (~5 min)
  if (dialect === 'github' && minuteTok && isFasterThanFiveMinutes(minuteTok.raw)) {
    warnings.push({
      code: 'GITHUB_SHORTEST_INTERVAL',
      severity: 'info',
      title: dict.warnings.githubIntervalNote.title,
      message: dict.warnings.githubIntervalNote.message,
      segments: ['minute'],
    });
  }

  return warnings;
}

export function parseCron(
  expression: string,
  dialect: CronDialect,
  locale: Locale = 'en',
): CronParseResult {
  const tokens = tokenizeCronExpression(expression, dialect);
  const validationError = validateCronTokens(tokens, dialect, locale);
  if (validationError) {
    return {
      ok: false,
      expression,
      dialect,
      tokens,
      error: validationError,
    };
  }

  // Cross-check with croner's CronPattern parser so simulator/heatmap never throw unexpectedly
  const spec = CRON_DIALECT_SPECS[dialect];
  const normalizedExpr = tokens.map((t) => t.raw).join(' ');
  try {
    const mode =
      dialect === 'quartz'
        ? tokens.length === 7
          ? '7-part'
          : '6-part'
        : '5-part';
    new CronPattern(normalizedExpr, spec.requiresUtc ? 'UTC' : undefined, { mode });
  } catch (err: unknown) {
    const first = tokens[0];
    const last = tokens[tokens.length - 1];
    return {
      ok: false,
      expression,
      dialect,
      tokens,
      error: {
        message: err instanceof Error ? err.message : 'Invalid cron pattern',
        start: first ? first.range[0] : 0,
        end: last ? last.range[1] : expression.length,
      },
    };
  }

  const warnings = detectCronWarnings(tokens, dialect, locale);
  return {
    ok: true,
    expression,
    dialect,
    tokens,
    hasSeconds: dialect === 'quartz',
    hasYear: dialect === 'quartz' && tokens.length === 7,
    warnings,
  };
}

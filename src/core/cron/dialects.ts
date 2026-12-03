import { resolveDictionary, type CronDictionary, type Locale } from '../i18n';
import type {
  CronDialect,
  CronDialectSpec,
  CronFieldToken,
  CronParseError,
  CronSegmentKey,
} from './types';

export const CRON_DIALECT_SPECS: Record<CronDialect, CronDialectSpec> = {
  unix: {
    id: 'unix',
    minFields: 5,
    maxFields: 5,
    allowExtendedTokens: false,
    defaultTimezone: 'local',
    requiresUtc: false,
  },
  cloudflare: {
    id: 'cloudflare',
    minFields: 5,
    maxFields: 5,
    allowExtendedTokens: false,
    defaultTimezone: 'UTC',
    requiresUtc: true,
  },
  github: {
    id: 'github',
    minFields: 5,
    maxFields: 5,
    allowExtendedTokens: false,
    defaultTimezone: 'UTC',
    requiresUtc: true,
  },
  quartz: {
    id: 'quartz',
    minFields: 6,
    maxFields: 7,
    allowExtendedTokens: true,
    defaultTimezone: 'local',
    requiresUtc: false,
  },
};

export const MONTH_ALIASES: Record<string, number> = {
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

export const WEEKDAY_ALIASES: Record<string, number> = {
  SUN: 0,
  MON: 1,
  TUE: 2,
  WED: 3,
  THU: 4,
  FRI: 5,
  SAT: 6,
};

interface FieldBounds {
  min: number;
  max: number;
  rangeLabel: string;
  aliases?: Record<string, number>;
}

const FIELD_BOUNDS: Record<CronSegmentKey, FieldBounds> = {
  second: { min: 0, max: 59, rangeLabel: '0–59' },
  minute: { min: 0, max: 59, rangeLabel: '0–59' },
  hour: { min: 0, max: 23, rangeLabel: '0–23' },
  dayOfMonth: { min: 1, max: 31, rangeLabel: '1–31' },
  month: { min: 1, max: 12, rangeLabel: '1–12 or JAN–DEC', aliases: MONTH_ALIASES },
  dayOfWeek: { min: 0, max: 7, rangeLabel: '0–7 or SUN–SAT', aliases: WEEKDAY_ALIASES },
  year: { min: 1970, max: 2999, rangeLabel: '1970–2999' },
};

function parseNumericOrAlias(
  raw: string,
  bounds: FieldBounds,
): number | null {
  const upper = raw.toUpperCase();
  if (bounds.aliases && upper in bounds.aliases) {
    const val = bounds.aliases[upper];
    return val !== undefined ? val : null;
  }
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < bounds.min || num > bounds.max) {
    return null;
  }
  return num;
}

function validateStandardPart(
  part: string,
  token: CronFieldToken,
  bounds: FieldBounds,
  dict: CronDictionary,
): CronParseError | null {
  if (part === '*') {
    return null;
  }

  const slashIdx = part.indexOf('/');
  if (slashIdx !== -1) {
    const basePart = part.slice(0, slashIdx);
    const stepPart = part.slice(slashIdx + 1);

    if (!/^\d+$/.test(stepPart)) {
      return {
        message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }
    const step = Number(stepPart);
    if (step < 1 || step > bounds.max - bounds.min + 1) {
      return {
        message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }

    if (basePart === '*') {
      return null;
    }

    // Also allow start-end/step
    const dashIdx = basePart.indexOf('-');
    if (dashIdx !== -1) {
      const startVal = parseNumericOrAlias(basePart.slice(0, dashIdx), bounds);
      const endVal = parseNumericOrAlias(basePart.slice(dashIdx + 1), bounds);
      if (startVal === null || endVal === null || startVal > endVal) {
        return {
          message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
          start: token.range[0],
          end: token.range[1],
          segment: token.key,
        };
      }
      return null;
    }

    return {
      message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
      start: token.range[0],
      end: token.range[1],
      segment: token.key,
    };
  }

  const dashIdx = part.indexOf('-');
  if (dashIdx !== -1) {
    const startVal = parseNumericOrAlias(part.slice(0, dashIdx), bounds);
    const endVal = parseNumericOrAlias(part.slice(dashIdx + 1), bounds);
    if (startVal === null || endVal === null || startVal > endVal) {
      return {
        message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }
    return null;
  }

  const singleVal = parseNumericOrAlias(part, bounds);
  if (singleVal === null) {
    return {
      message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
      start: token.range[0],
      end: token.range[1],
      segment: token.key,
    };
  }
  return null;
}

function validateQuartzExtendedPart(
  part: string,
  token: CronFieldToken,
  bounds: FieldBounds,
  dict: CronDictionary,
): CronParseError | null {
  const upper = part.toUpperCase();

  if (token.key === 'dayOfMonth') {
    if (upper === '?' || upper === 'L' || upper === 'LW') {
      return null;
    }
    const nearestWeekdayMatch = /^(\d+)W$/.exec(upper);
    if (nearestWeekdayMatch && nearestWeekdayMatch[1]) {
      const day = Number(nearestWeekdayMatch[1]);
      if (day >= 1 && day <= 31) {
        return null;
      }
      return {
        message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }
  }

  if (token.key === 'dayOfWeek') {
    if (upper === '?' || upper === 'L') {
      return null;
    }
    const lastDowMatch = /^([0-7]|SUN|MON|TUE|WED|THU|FRI|SAT)L$/.exec(upper);
    if (lastDowMatch) {
      return null;
    }
    const nthMatch = /^([0-7]|SUN|MON|TUE|WED|THU|FRI|SAT)#([1-5])$/.exec(upper);
    if (nthMatch) {
      return null;
    }
  }

  return validateStandardPart(part, token, bounds, dict);
}

export function validateCronTokens(
  tokens: CronFieldToken[],
  dialect: CronDialect,
  locale: Locale = 'en',
): CronParseError | null {
  const dict = resolveDictionary(locale).cron;
  const spec = CRON_DIALECT_SPECS[dialect];

  const firstToken = tokens[0];
  if (!firstToken) {
    return {
      message: dict.errors.emptyExpression,
      start: 0,
      end: 0,
    };
  }

  if (firstToken.raw.startsWith('@')) {
    return {
      message: dict.errors.unsupportedMacro(firstToken.raw),
      start: firstToken.range[0],
      end: firstToken.range[1],
      segment: firstToken.key,
    };
  }

  if (tokens.length < spec.minFields || tokens.length > spec.maxFields) {
    const expectedLabel =
      spec.minFields === spec.maxFields
        ? `${spec.minFields}`
        : `${spec.minFields} or ${spec.maxFields}`;
    const lastToken = tokens[tokens.length - 1] ?? firstToken;
    return {
      message: dict.errors.invalidFieldCount(expectedLabel, tokens.length),
      start: firstToken.range[0],
      end: lastToken.range[1],
    };
  }

  for (const token of tokens) {
    if (!token.raw) {
      continue;
    }

    const hasExtendedChars = /[?LW#]/i.test(token.raw);
    if (!spec.allowExtendedTokens && hasExtendedChars) {
      return {
        message: dict.errors.unsupportedToken(token.raw, dict.dialects[dialect].name, token.key),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }

    // Quartz '?' must stand alone, not inside comma lists
    if (token.raw.includes('?') && token.raw !== '?') {
      return {
        message: dict.errors.invalidFieldValue(token.raw, token.key, FIELD_BOUNDS[token.key].rangeLabel),
        start: token.range[0],
        end: token.range[1],
        segment: token.key,
      };
    }

    const parts = token.raw.split(',');
    const bounds = FIELD_BOUNDS[token.key];

    for (const part of parts) {
      if (part.length === 0) {
        return {
          message: dict.errors.invalidFieldValue(token.raw, token.key, bounds.rangeLabel),
          start: token.range[0],
          end: token.range[1],
          segment: token.key,
        };
      }

      const partError = spec.allowExtendedTokens
        ? validateQuartzExtendedPart(part, token, bounds, dict)
        : validateStandardPart(part, token, bounds, dict);

      if (partError) {
        return partError;
      }
    }
  }

  if (dialect === 'quartz') {
    const domToken = tokens.find((t) => t.key === 'dayOfMonth');
    const dowToken = tokens.find((t) => t.key === 'dayOfWeek');
    if (domToken && dowToken) {
      const domIsQ = domToken.raw === '?';
      const dowIsQ = dowToken.raw === '?';
      if (domIsQ && dowIsQ) {
        return {
          message: dict.errors.quartzBothQuestionMark,
          start: dowToken.range[0],
          end: dowToken.range[1],
          segment: 'dayOfWeek',
        };
      }
      if (!domIsQ && !dowIsQ) {
        return {
          message: dict.errors.quartzMissingQuestionMark,
          start: dowToken.range[0],
          end: dowToken.range[1],
          segment: 'dayOfWeek',
        };
      }
    }
  }

  return null;
}

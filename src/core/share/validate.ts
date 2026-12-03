import type { CronDialect, CronTestExpectation } from '../cron';
import type { Locale } from '../i18n';
import type { RegexTestAssertion } from '../regex';
import type {
  CompactCronTest,
  CompactRegexTest,
  ShareCronStateV1,
  SharePayloadV1,
  ShareRegexStateV1,
} from './types';

type RecordLike = Record<string, unknown>;

function isPlainObject(value: unknown): value is RecordLike {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown, maxLength = 32768): value is string {
  return typeof value === 'string' && value.length <= maxLength;
}

function isNonEmptyString(value: unknown, maxLength = 256): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'id';
}

function isCronDialect(value: unknown): value is CronDialect {
  return value === 'unix' || value === 'cloudflare' || value === 'github' || value === 'quartz';
}

function isRegexTestAssertion(value: unknown): value is RegexTestAssertion {
  return value === 'SHOULD_MATCH' || value === 'SHOULD_NOT_MATCH' || value === 'EXACT_GROUPS';
}

function isCronTestExpectation(value: unknown): value is CronTestExpectation {
  return value === 'SHOULD_TRIGGER' || value === 'SHOULD_SKIP';
}

function validateCompactRegexTest(item: unknown): item is CompactRegexTest {
  if (!isPlainObject(item)) return false;
  if (!isNonEmptyString(item['i'], 128)) return false;
  if (!isString(item['l'], 256)) return false;
  if (!isString(item['s'], 16384)) return false;
  if (!isRegexTestAssertion(item['a'])) return false;

  if (item['g'] !== undefined) {
    if (!isPlainObject(item['g'])) return false;
    for (const val of Object.values(item['g'])) {
      if (val !== null && typeof val !== 'string') {
        return false;
      }
    }
  }
  return true;
}

function validateCompactCronTest(item: unknown): item is CompactCronTest {
  if (!isPlainObject(item)) return false;
  if (!isNonEmptyString(item['i'], 128)) return false;
  if (!isString(item['l'], 256)) return false;
  if (!isNonEmptyString(item['t'], 128)) return false;
  if (!isNonEmptyString(item['z'], 128)) return false;
  if (!isCronTestExpectation(item['e'])) return false;
  return true;
}

function validateRegexState(raw: unknown): raw is ShareRegexStateV1 {
  if (!isPlainObject(raw)) return false;
  if (!isString(raw['p'], 8192)) return false;
  if (!isString(raw['f'], 16)) return false;
  if (!isString(raw['t'], 32768)) return false;
  if (!Array.isArray(raw['c']) || raw['c'].length > 100) return false;
  return raw['c'].every(validateCompactRegexTest);
}

function validateCronState(raw: unknown): raw is ShareCronStateV1 {
  if (!isPlainObject(raw)) return false;
  if (!isString(raw['e'], 256)) return false;
  if (!isCronDialect(raw['d'])) return false;
  if (!Array.isArray(raw['tz']) || raw['tz'].length !== 2) return false;
  if (!isNonEmptyString(raw['tz'][0], 128) || !isNonEmptyString(raw['tz'][1], 128)) return false;
  if (raw['b'] !== undefined) {
    if (!isNonEmptyString(raw['b'], 128) || Number.isNaN(Date.parse(raw['b']))) {
      return false;
    }
  }
  if (!Array.isArray(raw['c']) || raw['c'].length > 100) return false;
  return raw['c'].every(validateCompactCronTest);
}

export function validateSharePayload(
  raw: unknown,
): { ok: true; payload: SharePayloadV1 } | { ok: false; message: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, message: 'Share payload must be a JSON object.' };
  }

  if (raw['v'] !== 1) {
    return { ok: false, message: 'Unsupported share payload version.' };
  }

  const mode = raw['m'];
  if (mode !== 'regex' && mode !== 'cron') {
    return { ok: false, message: 'Invalid share payload workspace mode.' };
  }

  if (raw['loc'] !== undefined && !isLocale(raw['loc'])) {
    return { ok: false, message: 'Invalid share payload locale.' };
  }

  if (raw['r'] !== undefined && !validateRegexState(raw['r'])) {
    return { ok: false, message: 'Invalid regex state in share payload.' };
  }

  if (raw['k'] !== undefined && !validateCronState(raw['k'])) {
    return { ok: false, message: 'Invalid cron state in share payload.' };
  }

  if (mode === 'regex' && raw['r'] === undefined) {
    return { ok: false, message: 'Missing regex state for regex mode share link.' };
  }

  if (mode === 'cron' && raw['k'] === undefined) {
    return { ok: false, message: 'Missing cron state for cron mode share link.' };
  }

  const payload: SharePayloadV1 = {
    v: 1,
    m: mode,
    ...(raw['loc'] !== undefined ? { loc: raw['loc'] } : {}),
    ...(raw['r'] !== undefined ? { r: raw['r'] } : {}),
    ...(raw['k'] !== undefined ? { k: raw['k'] } : {}),
  };

  return { ok: true, payload };
}

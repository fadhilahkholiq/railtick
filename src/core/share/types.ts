import type { CronDialect, CronTestExpectation } from '../cron';
import type { Locale } from '../i18n';
import type { RegexTestAssertion } from '../regex';

export const MAX_RAW_HASH_BYTES = 16 * 1024;
export const MAX_DECOMPRESSED_BYTES = 64 * 1024;
export const URL_LENGTH_WARNING_THRESHOLD = 4096;

export interface CompactRegexTest {
  i: string;
  l: string;
  s: string;
  a: RegexTestAssertion;
  g?: Record<string, string | null>;
}

export interface CompactCronTest {
  i: string;
  l: string;
  t: string;
  z: string;
  e: CronTestExpectation;
}

export interface ShareRegexStateV1 {
  p: string;
  f: string;
  t: string;
  c: CompactRegexTest[];
}

export interface ShareCronStateV1 {
  e: string;
  d: CronDialect;
  tz: [string, string];
  b?: string;
  c: CompactCronTest[];
}

export interface SharePayloadV1 {
  v: 1;
  m: 'regex' | 'cron';
  loc?: Locale;
  r?: ShareRegexStateV1;
  k?: ShareCronStateV1;
}

export interface EncodeShareResult {
  encoded: string;
  hash: string;
  length: number;
  exceedsUrlWarning: boolean;
}

export type DecodeFailureReason =
  | 'EMPTY'
  | 'TOO_LARGE_RAW'
  | 'INVALID_BASE64'
  | 'DECOMPRESS_FAILED'
  | 'TOO_LARGE_DECOMPRESSED'
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA';

export type DecodeShareResult =
  | {
      ok: true;
      payload: SharePayloadV1;
    }
  | {
      ok: false;
      reason: DecodeFailureReason;
      message: string;
    };

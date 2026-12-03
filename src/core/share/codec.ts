import { Unzlib, strFromU8, strToU8, zlibSync } from 'fflate';
import type { CronTestCase } from '../cron';
import type { RegexTestCase } from '../regex';
import {
  MAX_DECOMPRESSED_BYTES,
  MAX_RAW_HASH_BYTES,
  URL_LENGTH_WARNING_THRESHOLD,
  type CompactCronTest,
  type CompactRegexTest,
  type DecodeShareResult,
  type EncodeShareResult,
  type SharePayloadV1,
} from './types';
import { validateSharePayload } from './validate';

const BASE64URL_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const BASE64URL_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < BASE64URL_ALPHABET.length; i += 1) {
  const code = BASE64URL_ALPHABET.charCodeAt(i);
  BASE64URL_LOOKUP[code] = i;
}

class DecompressionBombError extends Error {
  constructor() {
    super(`Decompressed payload exceeds ${MAX_DECOMPRESSED_BYTES} byte limit.`);
  }
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = hasB2 ? (bytes[i + 2] ?? 0) : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64URL_ALPHABET[(triplet >> 18) & 0x3f] ?? '';
    out += BASE64URL_ALPHABET[(triplet >> 12) & 0x3f] ?? '';
    if (hasB1) {
      out += BASE64URL_ALPHABET[(triplet >> 6) & 0x3f] ?? '';
    }
    if (hasB2) {
      out += BASE64URL_ALPHABET[triplet & 0x3f] ?? '';
    }
  }
  return out;
}

export function base64UrlToBytes(encoded: string): Uint8Array | null {
  if (encoded.length === 0 || encoded.length % 4 === 1) {
    return null;
  }

  const values = new Uint8Array(encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    const code = encoded.charCodeAt(i);
    if (code >= 128) {
      return null;
    }
    const val = BASE64URL_LOOKUP[code];
    if (val === undefined || val < 0) {
      return null;
    }
    values[i] = val;
  }

  const fullGroups = Math.floor(encoded.length / 4);
  const remainder = encoded.length % 4;
  const outputLen =
    fullGroups * 3 + (remainder === 2 ? 1 : remainder === 3 ? 2 : 0);
  const out = new Uint8Array(outputLen);

  let inIdx = 0;
  let outIdx = 0;
  for (let g = 0; g < fullGroups; g += 1) {
    const v0 = values[inIdx++] ?? 0;
    const v1 = values[inIdx++] ?? 0;
    const v2 = values[inIdx++] ?? 0;
    const v3 = values[inIdx++] ?? 0;
    const triplet = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outIdx++] = (triplet >> 16) & 0xff;
    out[outIdx++] = (triplet >> 8) & 0xff;
    out[outIdx++] = triplet & 0xff;
  }

  if (remainder === 2) {
    const v0 = values[inIdx++] ?? 0;
    const v1 = values[inIdx++] ?? 0;
    out[outIdx++] = ((v0 << 2) | (v1 >> 4)) & 0xff;
  } else if (remainder === 3) {
    const v0 = values[inIdx++] ?? 0;
    const v1 = values[inIdx++] ?? 0;
    const v2 = values[inIdx++] ?? 0;
    out[outIdx++] = ((v0 << 2) | (v1 >> 4)) & 0xff;
    out[outIdx++] = (((v1 & 0x0f) << 4) | (v2 >> 2)) & 0xff;
  }

  return out;
}

export function extractShareTokenFromHash(rawHashOrToken: string): string {
  const trimmed = rawHashOrToken.trim();
  const withoutHash = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (withoutHash.startsWith('s=')) {
    return withoutHash.slice(2);
  }
  const params = new URLSearchParams(withoutHash);
  const sParam = params.get('s');
  if (sParam !== null) {
    return sParam;
  }
  return withoutHash;
}

export function encodeSharePayload(payload: SharePayloadV1): EncodeShareResult {
  const json = JSON.stringify(payload);
  const rawBytes = strToU8(json);
  const compressed = zlibSync(rawBytes, { level: 9 });
  const encoded = bytesToBase64Url(compressed);
  const hash = `#s=${encoded}`;
  return {
    encoded,
    hash,
    length: hash.length,
    exceedsUrlWarning: hash.length > URL_LENGTH_WARNING_THRESHOLD,
  };
}

function inflateWithByteLimit(compressed: Uint8Array): Uint8Array {
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  const stream = new Unzlib((chunk) => {
    totalBytes += chunk.length;
    if (totalBytes > MAX_DECOMPRESSED_BYTES) {
      throw new DecompressionBombError();
    }
    chunks.push(chunk);
  });

  // Push in bounded slices so streaming callbacks abort promptly on large payloads
  const sliceSize = 1024;
  for (let offset = 0; offset < compressed.length; offset += sliceSize) {
    const isFinal = offset + sliceSize >= compressed.length;
    stream.push(compressed.subarray(offset, offset + sliceSize), isFinal);
  }

  const combined = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const chunk of chunks) {
    combined.set(chunk, cursor);
    cursor += chunk.length;
  }
  return combined;
}

export function decodeSharePayload(rawHashOrToken: string): DecodeShareResult {
  const token = extractShareTokenFromHash(rawHashOrToken);
  if (token.length === 0) {
    return {
      ok: false,
      reason: 'EMPTY',
      message: 'Share hash token is empty.',
    };
  }

  if (token.length > MAX_RAW_HASH_BYTES || strToU8(token).length > MAX_RAW_HASH_BYTES) {
    return {
      ok: false,
      reason: 'TOO_LARGE_RAW',
      message: `Share hash exceeds maximum raw size of ${MAX_RAW_HASH_BYTES} bytes.`,
    };
  }

  const compressed = base64UrlToBytes(token);
  if (!compressed) {
    return {
      ok: false,
      reason: 'INVALID_BASE64',
      message: 'Share hash contains invalid Base64URL encoding.',
    };
  }

  let inflated: Uint8Array;
  try {
    inflated = inflateWithByteLimit(compressed);
  } catch (err: unknown) {
    if (err instanceof DecompressionBombError) {
      return {
        ok: false,
        reason: 'TOO_LARGE_DECOMPRESSED',
        message: err.message,
      };
    }
    return {
      ok: false,
      reason: 'DECOMPRESS_FAILED',
      message: err instanceof Error ? err.message : 'Failed to decompress share hash.',
    };
  }

  let parsed: unknown;
  try {
    const json = strFromU8(inflated);
    parsed = JSON.parse(json) as unknown;
  } catch (err: unknown) {
    return {
      ok: false,
      reason: 'INVALID_JSON',
      message: err instanceof Error ? err.message : 'Share hash payload is not valid JSON.',
    };
  }

  const validated = validateSharePayload(parsed);
  if (!validated.ok) {
    return {
      ok: false,
      reason: 'INVALID_SCHEMA',
      message: validated.message,
    };
  }

  return {
    ok: true,
    payload: validated.payload,
  };
}

export function toCompactRegexTests(cases: RegexTestCase[]): CompactRegexTest[] {
  return cases.map((tc) => {
    const compact: CompactRegexTest = {
      i: tc.id,
      l: tc.label,
      s: tc.input,
      a: tc.assertion,
    };
    if (tc.expectedGroups) {
      const encodedGroups: Record<string, string | null> = {};
      for (const [key, value] of Object.entries(tc.expectedGroups)) {
        encodedGroups[key] = value === undefined ? null : value;
      }
      compact.g = encodedGroups;
    }
    return compact;
  });
}

export function fromCompactRegexTests(cases: CompactRegexTest[]): RegexTestCase[] {
  return cases.map((tc) => {
    const out: RegexTestCase = {
      id: tc.i,
      label: tc.l,
      input: tc.s,
      assertion: tc.a,
    };
    if (tc.g) {
      const expectedGroups: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(tc.g)) {
        expectedGroups[key] = value === null ? undefined : value;
      }
      out.expectedGroups = expectedGroups;
    }
    return out;
  });
}

export function toCompactCronTests(cases: CronTestCase[]): CompactCronTest[] {
  return cases.map((tc) => ({
    i: tc.id,
    l: tc.label,
    t: tc.isoTimestamp,
    z: tc.timezone,
    e: tc.expectation,
  }));
}

export function fromCompactCronTests(cases: CompactCronTest[]): CronTestCase[] {
  return cases.map((tc) => ({
    id: tc.i,
    label: tc.l,
    isoTimestamp: tc.t,
    timezone: tc.z,
    expectation: tc.e,
  }));
}

import { strToU8, zlibSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  MAX_RAW_HASH_BYTES,
  URL_LENGTH_WARNING_THRESHOLD,
  bytesToBase64Url,
  decodeSharePayload,
  encodeSharePayload,
  fromCompactRegexTests,
  toCompactRegexTests,
  type SharePayloadV1,
} from '../../src/core/share';
import { useCronStore, useRegexStore, useWorkspaceStore } from '../../src/store';

describe('Share URL codec & security guardrails', () => {
  it('round-trips Regex and Cron payloads via fflate + Base64URL without padding', () => {
    const regexTests = toCompactRegexTests([
      {
        id: 't1',
        label: 'Optional group undefined preserved',
        input: '2026-12',
        assertion: 'EXACT_GROUPS',
        expectedGroups: { year: '2026', day: undefined },
      },
    ]);

    const regexPayload: SharePayloadV1 = {
      v: 1,
      m: 'regex',
      loc: 'id',
      r: {
        p: '^(?<year>\\d{4})-(?<month>\\d{2})(?:-(?<day>\\d{2}))?$',
        f: 'gm',
        t: '2026-12',
        c: regexTests,
      },
    };

    const encodedRegex = encodeSharePayload(regexPayload);
    expect(encodedRegex.hash.startsWith('#s=')).toBe(true);
    expect(encodedRegex.encoded.includes('=')).toBe(false);
    expect(encodedRegex.exceedsUrlWarning).toBe(false);

    const decodedRegex = decodeSharePayload(encodedRegex.hash);
    expect(decodedRegex.ok).toBe(true);
    if (decodedRegex.ok) {
      expect(decodedRegex.payload).toEqual(regexPayload);
      const restoredTests = fromCompactRegexTests(decodedRegex.payload.r?.c ?? []);
      expect(restoredTests[0]?.expectedGroups).toEqual({ year: '2026', day: undefined });
    }

    const cronPayload: SharePayloadV1 = {
      v: 1,
      m: 'cron',
      loc: 'en',
      k: {
        e: '0 0 12 L * ?',
        d: 'quartz',
        tz: ['UTC', 'Asia/Jakarta'],
        b: '2028-02-28T00:00:00.000Z',
        c: [
          {
            i: 'c1',
            l: 'Leap day check',
            t: '2028-02-29T12:00:00.000Z',
            z: 'UTC',
            e: 'SHOULD_TRIGGER',
          },
        ],
      },
    };

    const encodedCron = encodeSharePayload(cronPayload);
    const decodedCron = decodeSharePayload(encodedCron.hash);
    expect(decodedCron.ok).toBe(true);
    if (decodedCron.ok) {
      expect(decodedCron.payload).toEqual(cronPayload);
    }
  });

  it('flags URL length warning when encoded hash exceeds 4096 chars', () => {
    // High-entropy PRNG text so zlib compressed output exceeds 4096 chars
    let state = 0x12345678;
    let highEntropy = '';
    for (let i = 0; i < 8000; i += 1) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      highEntropy += String.fromCharCode(33 + (Math.abs(state) % 94));
    }

    const encoded = encodeSharePayload({
      v: 1,
      m: 'regex',
      r: {
        p: 'abc',
        f: 'g',
        t: highEntropy,
        c: [],
      },
    });

    expect(encoded.length).toBeGreaterThan(URL_LENGTH_WARNING_THRESHOLD);
    expect(encoded.exceedsUrlWarning).toBe(true);
  });

  it('rejects raw payloads > 16 KB before decoding', () => {
    const oversizedToken = 'A'.repeat(MAX_RAW_HASH_BYTES + 1);
    const res = decodeSharePayload(`#s=${oversizedToken}`);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('TOO_LARGE_RAW');
    }
  });

  it('blocks decompression bombs exceeding 64 KB before JSON.parse', () => {
    // Compress 80 KB of zeros -> compresses to ~100 bytes (< 16 KB raw), inflates > 64 KB
    const bomb = new Uint8Array(80 * 1024);
    const compressed = zlibSync(bomb, { level: 9 });
    const token = bytesToBase64Url(compressed);
    expect(token.length).toBeLessThan(MAX_RAW_HASH_BYTES);

    const res = decodeSharePayload(`#s=${token}`);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toBe('TOO_LARGE_DECOMPRESSED');
    }
  });

  it('rejects empty, corrupted base64, invalid zlib, invalid JSON, and invalid schemas gracefully', () => {
    expect(decodeSharePayload('')).toMatchObject({ ok: false, reason: 'EMPTY' });
    expect(decodeSharePayload('#s=not!valid*base64')).toMatchObject({
      ok: false,
      reason: 'INVALID_BASE64',
    });
    expect(decodeSharePayload(`#s=${bytesToBase64Url(new Uint8Array([1, 2, 3, 4]))}`)).toMatchObject({
      ok: false,
      reason: 'DECOMPRESS_FAILED',
    });

    const invalidJson = bytesToBase64Url(zlibSync(strToU8('{not-json')));
    expect(decodeSharePayload(`#s=${invalidJson}`)).toMatchObject({
      ok: false,
      reason: 'INVALID_JSON',
    });

    const invalidSchema = bytesToBase64Url(
      zlibSync(strToU8(JSON.stringify({ v: 99, m: 'regex' }))),
    );
    expect(decodeSharePayload(`#s=${invalidSchema}`)).toMatchObject({
      ok: false,
      reason: 'INVALID_SCHEMA',
    });
  });

  it('hydrates Zustand workspace stores from valid hash and falls back with toast on corrupt hash', () => {
    useWorkspaceStore.getState().dismissToast();
    useWorkspaceStore.getState().setMode('cron');
    useWorkspaceStore.getState().setLocale('id');
    useCronStore.getState().setDialect('quartz');
    useCronStore.getState().setExpression('0 0 12 * * ?');

    const { hash } = useWorkspaceStore.getState().serializeToHash();

    // Mutate stores to different values, then hydrate back from hash
    useWorkspaceStore.getState().setMode('regex');
    useWorkspaceStore.getState().setLocale('en');
    useRegexStore.getState().setPattern('foo');

    const ok = useWorkspaceStore.getState().hydrateFromHash(hash);
    expect(ok).toBe(true);
    expect(useWorkspaceStore.getState().mode).toBe('cron');
    expect(useWorkspaceStore.getState().locale).toBe('id');
    expect(useCronStore.getState().expression).toBe('0 0 12 * * ?');
    expect(useCronStore.getState().dialect).toBe('quartz');

    // Corrupt hash triggers non-fatal toast without throwing
    const bad = useWorkspaceStore.getState().hydrateFromHash('#s=corrupt_data_here');
    expect(bad).toBe(false);
    expect(useWorkspaceStore.getState().toast?.severity).toBe('warning');

    useRegexStore.getState().resetRegexTimers();
  });
});

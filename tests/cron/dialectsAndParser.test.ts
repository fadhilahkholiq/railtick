import { describe, expect, it } from 'vitest';
import { parseCron, tokenizeCronExpression } from '../../src/core/cron';

describe('Cron dialects, tokenizer & trap detector', () => {
  it('preserves exact UTF-16 token offsets across irregular whitespace', () => {
    const expr = '  */15   9-17  *  JAN-MAR  1-5 ';
    const tokens = tokenizeCronExpression(expr, 'unix');

    expect(tokens.length).toBe(5);
    expect(tokens.map((t) => t.key)).toEqual([
      'minute',
      'hour',
      'dayOfMonth',
      'month',
      'dayOfWeek',
    ]);

    for (const tok of tokens) {
      expect(expr.slice(tok.range[0], tok.range[1])).toBe(tok.raw);
    }
  });

  it('validates all 4 dialects strictly', () => {
    // 5-field dialects accept standard 5-part expressions
    expect(parseCron('0 9 * * 1-5', 'unix').ok).toBe(true);
    expect(parseCron('*/5 * * * *', 'cloudflare').ok).toBe(true);
    expect(parseCron('0 0 1 * *', 'github').ok).toBe(true);

    // 5-field dialects reject Quartz extended tokens (?, L, W, #)
    for (const dialect of ['unix', 'cloudflare', 'github'] as const) {
      const qRes = parseCron('0 9 ? * 1', dialect);
      expect(qRes.ok).toBe(false);

      const lRes = parseCron('0 9 L * *', dialect);
      expect(lRes.ok).toBe(false);

      const wRes = parseCron('0 9 15W * *', dialect);
      expect(wRes.ok).toBe(false);

      const hashRes = parseCron('0 9 * * MON#2', dialect);
      expect(hashRes.ok).toBe(false);

      const sixRes = parseCron('0 0 9 * * 1', dialect);
      expect(sixRes.ok).toBe(false);

      const macroRes = parseCron('@daily', dialect);
      expect(macroRes.ok).toBe(false);
    }

    // Quartz accepts 6 and 7 fields with ?, L, W, #
    expect(parseCron('0 0 12 * * ?', 'quartz').ok).toBe(true);
    expect(parseCron('0 30 9 15W * ? 2028', 'quartz').ok).toBe(true);
    expect(parseCron('0 0 12 ? * MON#2', 'quartz').ok).toBe(true);
    expect(parseCron('0 0 12 L * ?', 'quartz').ok).toBe(true);

    // Quartz rejects 5 fields, both '?', and missing '?'
    expect(parseCron('0 12 * * *', 'quartz').ok).toBe(false);
    expect(parseCron('0 0 12 ? * ?', 'quartz').ok).toBe(false);
    expect(parseCron('0 0 12 15 * MON', 'quartz').ok).toBe(false);
  });

  it('detects the classic DOM + DOW OR trap in 5-field dialects but not in Quartz', () => {
    const trap = parseCron('0 9 15 * 1', 'unix', 'en');
    expect(trap.ok).toBe(true);
    if (trap.ok) {
      expect(trap.warnings.some((w) => w.code === 'DOM_DOW_OR_TRAP')).toBe(true);
    }

    const cfTrap = parseCron('0 9 1 * FRI', 'cloudflare', 'id');
    expect(cfTrap.ok).toBe(true);
    if (cfTrap.ok) {
      const w = cfTrap.warnings.find((item) => item.code === 'DOM_DOW_OR_TRAP');
      expect(w).toBeDefined();
      expect(w?.title).toContain('OR');
    }

    // No OR trap when one field is '*'
    const noTrap = parseCron('0 9 15 * *', 'unix');
    expect(noTrap.ok).toBe(true);
    if (noTrap.ok) {
      expect(noTrap.warnings.some((w) => w.code === 'DOM_DOW_OR_TRAP')).toBe(false);
    }

    // Quartz uses '?' so no OR trap warning
    const quartzOk = parseCron('0 0 9 15 * ?', 'quartz');
    expect(quartzOk.ok).toBe(true);
    if (quartzOk.ok) {
      expect(quartzOk.warnings.some((w) => w.code === 'DOM_DOW_OR_TRAP')).toBe(false);
    }
  });

  it('detects impossible calendar dates, leap day schedules, and high-frequency warnings', () => {
    const feb31 = parseCron('0 0 31 2 *', 'unix');
    expect(feb31.ok).toBe(true);
    if (feb31.ok) {
      expect(feb31.warnings.some((w) => w.code === 'IMPOSSIBLE_DATE')).toBe(true);
    }

    const apr31 = parseCron('0 0 31 APR,JUN *', 'unix');
    expect(apr31.ok).toBe(true);
    if (apr31.ok) {
      expect(apr31.warnings.some((w) => w.code === 'IMPOSSIBLE_DATE')).toBe(true);
    }

    // Day 31 across all months is valid (runs on 31-day months)
    const anyMonth31 = parseCron('0 0 31 * *', 'unix');
    expect(anyMonth31.ok).toBe(true);
    if (anyMonth31.ok) {
      expect(anyMonth31.warnings.some((w) => w.code === 'IMPOSSIBLE_DATE')).toBe(false);
    }

    const leapDay = parseCron('0 0 29 2 *', 'unix');
    expect(leapDay.ok).toBe(true);
    if (leapDay.ok) {
      expect(leapDay.warnings.some((w) => w.code === 'LEAP_DAY_ONLY')).toBe(true);
    }

    const ghEvery2Min = parseCron('*/2 * * * *', 'github');
    expect(ghEvery2Min.ok).toBe(true);
    if (ghEvery2Min.ok) {
      expect(ghEvery2Min.warnings.some((w) => w.code === 'GITHUB_SHORTEST_INTERVAL')).toBe(true);
    }

    const everySec = parseCron('* * * * * ?', 'quartz');
    expect(everySec.ok).toBe(true);
    if (everySec.ok) {
      expect(everySec.warnings.some((w) => w.code === 'HIGH_FREQUENCY_SECOND')).toBe(true);
    }
  });
});

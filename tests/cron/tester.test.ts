import { describe, expect, it } from 'vitest';
import { evaluateCronAssertions, type CronTestCase } from '../../src/core/cron';

describe('evaluateCronAssertions', () => {
  it('evaluates SHOULD_TRIGGER and SHOULD_SKIP for 5-field minute granularity', () => {
    const cases: CronTestCase[] = [
      {
        id: 't1',
        label: 'Matches Monday 09:00 UTC',
        isoTimestamp: '2026-01-05T09:00:00.000Z', // Monday
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 't2',
        label: 'Skips Sunday 09:00 UTC',
        isoTimestamp: '2026-01-04T09:00:00.000Z', // Sunday
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
      {
        id: 't3',
        label: 'Skips non-zero second offset in 5-field cron',
        isoTimestamp: '2026-01-05T09:00:30.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
      {
        id: 't4',
        label: 'Respects Asia/Jakarta timezone (09:00 WIB = 02:00 UTC)',
        isoTimestamp: '2026-01-05T02:00:00.000Z',
        timezone: 'Asia/Jakarta',
        expectation: 'SHOULD_TRIGGER',
      },
    ];

    const results = evaluateCronAssertions({
      expression: '0 9 * * 1-5',
      dialect: 'unix',
      testCases: cases,
    });

    expect(results.every((r) => r.passed)).toBe(true);
    expect(results[0]?.actualTriggered).toBe(true);
    expect(results[1]?.actualTriggered).toBe(false);
    expect(results[2]?.actualTriggered).toBe(false);
    expect(results[3]?.actualTriggered).toBe(true);
  });

  it('evaluates second-level granularity in Quartz 6-field mode', () => {
    const cases: CronTestCase[] = [
      {
        id: 'q1',
        label: 'Triggers at :30 second',
        isoTimestamp: '2026-01-01T12:00:30.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'q2',
        label: 'Skips :00 second',
        isoTimestamp: '2026-01-01T12:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
    ];

    const results = evaluateCronAssertions({
      expression: '30 0 12 * * ?',
      dialect: 'quartz',
      testCases: cases,
    });

    expect(results.every((r) => r.passed)).toBe(true);
  });
});

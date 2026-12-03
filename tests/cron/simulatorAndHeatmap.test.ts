import { describe, expect, it } from 'vitest';
import { generateCalendarHeatmap, simulateCronRuns } from '../../src/core/cron';

describe('Cron simulator & calendar heatmap', () => {
  it('handles leap year (2028-02-29) and month-end time travel accurately', () => {
    const leapSim = simulateCronRuns({
      expression: '0 0 29 2 *',
      dialect: 'unix',
      primaryTimeZone: 'UTC',
      secondaryTimeZone: 'Asia/Jakarta',
      baseDate: new Date('2028-02-28T00:00:00.000Z'),
      count: 2,
      locale: 'en',
    });

    expect(leapSim.nextRuns.map((r) => r.isoUtc)).toEqual([
      '2028-02-29T00:00:00.000Z',
      '2032-02-29T00:00:00.000Z',
    ]);
    // 00:00 UTC == 07:00 Asia/Jakarta
    expect(leapSim.nextRuns[0]?.secondaryFormatted).toContain('07:00');
    expect(leapSim.nextRuns[0]?.relativeLabel).toContain('in ');

    // Previous leap year was 2024
    expect(leapSim.previousRuns[0]?.isoUtc).toBe('2024-02-29T00:00:00.000Z');
    expect(leapSim.previousRuns[0]?.relativeLabel).toContain('ago');

    // Month-end rollover with Quartz 'L' across Jan -> Feb 2026
    const monthEndSim = simulateCronRuns({
      expression: '0 0 12 L * ?',
      dialect: 'quartz',
      primaryTimeZone: 'UTC',
      secondaryTimeZone: 'UTC',
      baseDate: new Date('2026-01-31T00:00:00.000Z'),
      count: 3,
    });
    expect(monthEndSim.nextRuns.map((r) => r.isoUtc)).toEqual([
      '2026-01-31T12:00:00.000Z',
      '2026-02-28T12:00:00.000Z',
      '2026-03-31T12:00:00.000Z',
    ]);
  });

  it('generates monthly calendar heatmap matrix and caps high-frequency schedules safely', () => {
    // Daily 09:00 UTC in Feb 2028 (leap year -> 29 days)
    const leapMonthMap = generateCalendarHeatmap({
      expression: '0 9 * * *',
      dialect: 'cloudflare',
      year: 2028,
      month: 2,
      timezone: 'UTC',
    });

    expect([35, 42]).toContain(leapMonthMap.days.length);
    expect(leapMonthMap.totalRunsInMonth).toBe(29);
    expect(leapMonthMap.hasCappedDays).toBe(false);

    const feb29 = leapMonthMap.days.find((d) => d.date === '2028-02-29');
    expect(feb29?.isCurrentMonth).toBe(true);
    expect(feb29?.runCount).toBe(1);
    expect(feb29?.sampleTimes).toEqual(['09:00']);

    // High-frequency per-minute schedule capped safely at maxRunsPerDay
    const highFreqMap = generateCalendarHeatmap({
      expression: '* * * * *',
      dialect: 'unix',
      year: 2026,
      month: 1,
      timezone: 'UTC',
      maxRunsPerDay: 50,
    });
    expect(highFreqMap.hasCappedDays).toBe(true);
    const jan1 = highFreqMap.days.find((d) => d.date === '2026-01-01');
    expect(jan1?.runCount).toBe(50);
    expect(jan1?.isCapped).toBe(true);
    expect(jan1?.sampleTimes.length).toBeLessThanOrEqual(6);
  });

  it('handles America/New_York DST transitions and impossible Feb 31 schedules cleanly', () => {
    // Spring forward on 2026-03-08 (02:00 jumps to 03:00 EDT)
    const dstSpring = simulateCronRuns({
      expression: '30 2 * * *',
      dialect: 'unix',
      primaryTimeZone: 'America/New_York',
      secondaryTimeZone: 'Asia/Jakarta',
      baseDate: new Date('2026-03-07T00:00:00.000Z'),
      count: 3,
    });
    expect(dstSpring.nextRuns.map((r) => r.isoUtc)).toEqual([
      '2026-03-07T07:30:00.000Z',
      '2026-03-08T07:00:00.000Z',
      '2026-03-09T06:30:00.000Z',
    ]);

    // Impossible Feb 31 yields 0 runs without hanging or throwing
    const feb31Sim = simulateCronRuns({
      expression: '0 0 31 2 *',
      dialect: 'unix',
      primaryTimeZone: 'UTC',
      secondaryTimeZone: 'UTC',
      baseDate: new Date('2026-01-01T00:00:00.000Z'),
      count: 5,
    });
    expect(feb31Sim.nextRuns).toHaveLength(0);

    const feb31Map = generateCalendarHeatmap({
      expression: '0 0 31 2 *',
      dialect: 'unix',
      year: 2026,
      month: 2,
      timezone: 'UTC',
    });
    expect(feb31Map.totalRunsInMonth).toBe(0);
  });
});

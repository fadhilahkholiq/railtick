import type { CronDialect, CronTestCase } from './types';

export interface CronPreset {
  id: string;
  nameEn: string;
  nameId: string;
  descriptionEn: string;
  descriptionId: string;
  expression: string;
  dialect: CronDialect;
  primaryTimeZone: string;
  testCases: CronTestCase[];
  isTrapDemo?: boolean;
}

export const CRON_PRESETS: CronPreset[] = [
  {
    id: 'every-15m',
    nameEn: 'Every 15 Minutes',
    nameId: 'Setiap 15 Menit',
    descriptionEn: 'Runs at :00, :15, :30, and :45 past every hour.',
    descriptionId: 'Berjalan pada menit :00, :15, :30, dan :45 setiap jam.',
    expression: '*/15 * * * *',
    dialect: 'unix',
    primaryTimeZone: 'UTC',
    testCases: [
      {
        id: 'e15-1',
        label: 'Triggers at :15',
        isoTimestamp: '2026-01-01T00:15:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'e15-2',
        label: 'Skips :10',
        isoTimestamp: '2026-01-01T00:10:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
    ],
  },
  {
    id: 'business-hours',
    nameEn: 'Business Hours (Mon–Fri)',
    nameId: 'Jam Kerja (Sen–Jum)',
    descriptionEn: 'Every 15 minutes between 09:00 and 17:59 on weekdays.',
    descriptionId: 'Setiap 15 menit antara pukul 09:00 hingga 17:59 di hari kerja.',
    expression: '*/15 9-17 * * 1-5',
    dialect: 'unix',
    primaryTimeZone: 'UTC',
    testCases: [
      {
        id: 'bh-1',
        label: 'Matches Monday 09:15 UTC',
        isoTimestamp: '2026-01-05T09:15:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'bh-2',
        label: 'Skips Sunday',
        isoTimestamp: '2026-01-04T09:15:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
    ],
  },
  {
    id: 'daily-backup',
    nameEn: 'Daily Backup 02:00 UTC',
    nameId: 'Backup Harian 02:00 UTC',
    descriptionEn: 'Cloudflare Workers cron trigger running daily at 02:00 UTC.',
    descriptionId: 'Cloudflare Workers cron trigger berjalan setiap hari pukul 02:00 UTC.',
    expression: '0 2 * * *',
    dialect: 'cloudflare',
    primaryTimeZone: 'UTC',
    testCases: [
      {
        id: 'db-1',
        label: 'Triggers at 02:00 UTC',
        isoTimestamp: '2026-06-15T02:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
    ],
  },
  {
    id: 'monthly-billing',
    nameEn: 'Monthly Billing (1st of Month)',
    nameId: 'Tagihan Bulanan (Tanggal 1)',
    descriptionEn: 'Runs at midnight UTC on the 1st day of every month.',
    descriptionId: 'Berjalan tengah malam UTC setiap tanggal 1 setiap bulan.',
    expression: '0 0 1 * *',
    dialect: 'unix',
    primaryTimeZone: 'UTC',
    testCases: [
      {
        id: 'mb-1',
        label: 'Triggers on Feb 1',
        isoTimestamp: '2026-02-01T00:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'mb-2',
        label: 'Skips Feb 2',
        isoTimestamp: '2026-02-02T00:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
    ],
  },
  {
    id: 'dom-dow-trap',
    nameEn: 'DOM + DOW "OR" Trap Demo',
    nameId: 'Demo Jebakan "OR" DOM + DOW',
    descriptionEn:
      'Runs at 09:00 on the 15th of the month OR on any Monday — classic POSIX cron pitfall.',
    descriptionId:
      'Berjalan pukul 09:00 pada tanggal 15 ATAU setiap hari Senin — jebakan klasik cron POSIX.',
    expression: '0 9 15 * 1',
    dialect: 'unix',
    primaryTimeZone: 'UTC',
    isTrapDemo: true,
    testCases: [
      {
        id: 'trap-1',
        label: 'Triggers on Monday even when NOT 15th',
        isoTimestamp: '2026-01-05T09:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'trap-2',
        label: 'Triggers on 15th (Thursday) too',
        isoTimestamp: '2026-01-15T09:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
    ],
  },
  {
    id: 'quartz-last-weekday',
    nameEn: 'Quartz Last Weekday of Month',
    nameId: 'Quartz Hari Kerja Terakhir Bulan',
    descriptionEn: 'Runs at 18:00:00 on the last Monday–Friday weekday of each month (LW).',
    descriptionId: 'Berjalan pukul 18:00:00 pada hari kerja terakhir (Sen–Jum) tiap bulan (LW).',
    expression: '0 0 18 LW * ?',
    dialect: 'quartz',
    primaryTimeZone: 'UTC',
    testCases: [
      {
        id: 'qlw-1',
        label: 'Jan 2026 last weekday is Fri Jan 30',
        isoTimestamp: '2026-01-30T18:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_TRIGGER',
      },
      {
        id: 'qlw-2',
        label: 'Skips Saturday Jan 31',
        isoTimestamp: '2026-01-31T18:00:00.000Z',
        timezone: 'UTC',
        expectation: 'SHOULD_SKIP',
      },
    ],
  },
];

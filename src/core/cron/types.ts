export type CronDialect = 'unix' | 'cloudflare' | 'github' | 'quartz';

export type CronSegmentKey =
  | 'second'
  | 'minute'
  | 'hour'
  | 'dayOfMonth'
  | 'month'
  | 'dayOfWeek'
  | 'year';

export interface CronFieldToken {
  key: CronSegmentKey;
  raw: string;
  range: [number, number];
  index: number;
}

export type CronWarningCode =
  | 'DOM_DOW_OR_TRAP'
  | 'IMPOSSIBLE_DATE'
  | 'LEAP_DAY_ONLY'
  | 'HIGH_FREQUENCY_MINUTE'
  | 'HIGH_FREQUENCY_SECOND'
  | 'GITHUB_SHORTEST_INTERVAL'
  | 'QUARTZ_QUESTION_MARK';

export interface CronWarning {
  code: CronWarningCode;
  severity: 'warning' | 'info';
  title: string;
  message: string;
  segments: CronSegmentKey[];
}

export interface CronParseError {
  message: string;
  start: number;
  end: number;
  segment?: CronSegmentKey;
}

export type CronParseResult =
  | {
      ok: true;
      expression: string;
      dialect: CronDialect;
      tokens: CronFieldToken[];
      hasSeconds: boolean;
      hasYear: boolean;
      warnings: CronWarning[];
    }
  | {
      ok: false;
      expression: string;
      dialect: CronDialect;
      tokens: CronFieldToken[];
      error: CronParseError;
    };

export interface CronDialectSpec {
  id: CronDialect;
  minFields: number;
  maxFields: number;
  allowExtendedTokens: boolean;
  defaultTimezone: 'local' | 'UTC';
  requiresUtc: boolean;
}

export interface SimRun {
  timestamp: number;
  isoUtc: string;
  primaryFormatted: string;
  secondaryFormatted: string;
  primaryTimeZone: string;
  secondaryTimeZone: string;
  relativeLabel: string;
}

export interface HeatmapDay {
  date: string;
  dayOfMonth: number;
  isCurrentMonth: boolean;
  runCount: number;
  isCapped: boolean;
  sampleTimes: string[];
}

export interface CalendarHeatmapMatrix {
  year: number;
  month: number;
  timezone: string;
  totalRunsInMonth: number;
  hasCappedDays: boolean;
  days: HeatmapDay[];
}

export type CronTestExpectation = 'SHOULD_TRIGGER' | 'SHOULD_SKIP';

export interface CronTestCase {
  id: string;
  label: string;
  isoTimestamp: string;
  timezone: string;
  expectation: CronTestExpectation;
}

export interface CronTestResult {
  testId: string;
  passed: boolean;
  actualTriggered: boolean;
  evaluatedAtIso: string;
  nearestRunIso?: string;
  message?: string;
}

export interface CronSegmentDescription {
  key: CronSegmentKey;
  label: string;
  raw: string;
  description: string;
  range: [number, number];
}

export interface CronHumanizedResult {
  summary: string;
  segments: CronSegmentDescription[];
}

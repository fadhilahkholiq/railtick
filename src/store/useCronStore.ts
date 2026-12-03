import { create } from 'zustand';
import {
  evaluateCronAssertions,
  generateCalendarHeatmap,
  humanizeCronExpression,
  parseCron,
  simulateCronRuns,
  type CalendarHeatmapMatrix,
  type CronDialect,
  type CronHumanizedResult,
  type CronParseResult,
  type CronTestCase,
  type CronTestResult,
  type SimRun,
} from '../core/cron';
import type { Locale } from '../core/i18n';
import { fromCompactCronTests, type ShareCronStateV1 } from '../core/share';

function detectLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const DEFAULT_EXPRESSION = '*/15 9-17 * * 1-5';
const DEFAULT_DIALECT: CronDialect = 'unix';
const DEFAULT_PRIMARY_TZ = 'UTC';
const DEFAULT_SECONDARY_TZ = detectLocalTimeZone();
const DEFAULT_BASE_DATE = new Date();
const DEFAULT_TEST_CASES: CronTestCase[] = [
  {
    id: 'cr-1',
    label: 'Weekday business hour',
    isoTimestamp: '2026-01-05T09:15:00.000Z',
    timezone: 'UTC',
    expectation: 'SHOULD_TRIGGER',
  },
  {
    id: 'cr-2',
    label: 'Skips Sunday',
    isoTimestamp: '2026-01-04T09:15:00.000Z',
    timezone: 'UTC',
    expectation: 'SHOULD_SKIP',
  },
];

interface DerivedCronOutput {
  parseResult: CronParseResult;
  humanized: CronHumanizedResult | null;
  nextRuns: SimRun[];
  previousRuns: SimRun[];
  heatmap: CalendarHeatmapMatrix | null;
  testResults: CronTestResult[];
}

function computeDerivedCron(params: {
  expression: string;
  dialect: CronDialect;
  primaryTimeZone: string;
  secondaryTimeZone: string;
  baseDateIso: string;
  heatmapYear: number;
  heatmapMonth: number;
  testCases: CronTestCase[];
  locale: Locale;
}): DerivedCronOutput {
  const parseResult = parseCron(params.expression, params.dialect, params.locale);
  if (!parseResult.ok) {
    return {
      parseResult,
      humanized: null,
      nextRuns: [],
      previousRuns: [],
      heatmap: null,
      testResults: [],
    };
  }

  const humanized = humanizeCronExpression(parseResult.tokens, params.dialect, params.locale);
  const parsedBaseMs = Date.parse(params.baseDateIso);
  const baseDate = Number.isNaN(parsedBaseMs) ? new Date() : new Date(parsedBaseMs);

  let nextRuns: SimRun[] = [];
  let previousRuns: SimRun[] = [];
  let heatmap: CalendarHeatmapMatrix | null = null;
  let testResults: CronTestResult[] = [];

  try {
    const sim = simulateCronRuns({
      expression: params.expression,
      dialect: params.dialect,
      primaryTimeZone: params.primaryTimeZone,
      secondaryTimeZone: params.secondaryTimeZone,
      baseDate,
      count: 10,
      locale: params.locale,
    });
    nextRuns = sim.nextRuns;
    previousRuns = sim.previousRuns;

    heatmap = generateCalendarHeatmap({
      expression: params.expression,
      dialect: params.dialect,
      year: params.heatmapYear,
      month: params.heatmapMonth,
      timezone: params.primaryTimeZone,
    });

    testResults = evaluateCronAssertions({
      expression: params.expression,
      dialect: params.dialect,
      testCases: params.testCases,
    });
  } catch {
    // Gracefully yield empty simulation arrays if timezone or runtime constraint fails
  }

  return {
    parseResult,
    humanized,
    nextRuns,
    previousRuns,
    heatmap,
    testResults,
  };
}

export interface CronState extends DerivedCronOutput {
  expression: string;
  dialect: CronDialect;
  primaryTimeZone: string;
  secondaryTimeZone: string;
  baseDateIso: string;
  heatmapYear: number;
  heatmapMonth: number;
  testCases: CronTestCase[];
  locale: Locale;
  setExpression: (expression: string) => void;
  setDialect: (dialect: CronDialect) => void;
  setPrimaryTimeZone: (timeZone: string) => void;
  setSecondaryTimeZone: (timeZone: string) => void;
  setBaseDateIso: (baseDateIso: string) => void;
  setHeatmapMonth: (year: number, month: number) => void;
  setTestCases: (testCases: CronTestCase[]) => void;
  addTestCase: (testCase: CronTestCase) => void;
  updateTestCase: (id: string, patch: Partial<CronTestCase>) => void;
  removeTestCase: (id: string) => void;
  recompute: (locale?: Locale) => void;
  hydrateFromCronShare: (shared: ShareCronStateV1, locale: Locale) => void;
}

const initialBaseIso = DEFAULT_BASE_DATE.toISOString();
const initialHeatmapYear = DEFAULT_BASE_DATE.getUTCFullYear();
const initialHeatmapMonth = DEFAULT_BASE_DATE.getUTCMonth() + 1;

const initialDerived = computeDerivedCron({
  expression: DEFAULT_EXPRESSION,
  dialect: DEFAULT_DIALECT,
  primaryTimeZone: DEFAULT_PRIMARY_TZ,
  secondaryTimeZone: DEFAULT_SECONDARY_TZ,
  baseDateIso: initialBaseIso,
  heatmapYear: initialHeatmapYear,
  heatmapMonth: initialHeatmapMonth,
  testCases: DEFAULT_TEST_CASES,
  locale: 'en',
});

export const useCronStore = create<CronState>((set, get) => {
  const refresh = (overrides: Partial<CronState> = {}) => {
    const state = { ...get(), ...overrides };
    const derived = computeDerivedCron({
      expression: state.expression,
      dialect: state.dialect,
      primaryTimeZone: state.primaryTimeZone,
      secondaryTimeZone: state.secondaryTimeZone,
      baseDateIso: state.baseDateIso,
      heatmapYear: state.heatmapYear,
      heatmapMonth: state.heatmapMonth,
      testCases: state.testCases,
      locale: state.locale,
    });
    set({ ...overrides, ...derived });
  };

  return {
    expression: DEFAULT_EXPRESSION,
    dialect: DEFAULT_DIALECT,
    primaryTimeZone: DEFAULT_PRIMARY_TZ,
    secondaryTimeZone: DEFAULT_SECONDARY_TZ,
    baseDateIso: initialBaseIso,
    heatmapYear: initialHeatmapYear,
    heatmapMonth: initialHeatmapMonth,
    testCases: DEFAULT_TEST_CASES,
    locale: 'en',
    ...initialDerived,

    setExpression: (expression) => {
      refresh({ expression });
    },

    setDialect: (dialect) => {
      const nextPrimaryTz =
        dialect === 'cloudflare' || dialect === 'github' ? 'UTC' : get().primaryTimeZone;
      refresh({ dialect, primaryTimeZone: nextPrimaryTz });
    },

    setPrimaryTimeZone: (primaryTimeZone) => {
      refresh({ primaryTimeZone });
    },

    setSecondaryTimeZone: (secondaryTimeZone) => {
      refresh({ secondaryTimeZone });
    },

    setBaseDateIso: (baseDateIso) => {
      const ms = Date.parse(baseDateIso);
      if (!Number.isNaN(ms)) {
        const d = new Date(ms);
        refresh({
          baseDateIso,
          heatmapYear: d.getUTCFullYear(),
          heatmapMonth: d.getUTCMonth() + 1,
        });
      } else {
        refresh({ baseDateIso });
      }
    },

    setHeatmapMonth: (heatmapYear, heatmapMonth) => {
      refresh({ heatmapYear, heatmapMonth });
    },

    setTestCases: (testCases) => {
      refresh({ testCases });
    },

    addTestCase: (testCase) => {
      refresh({ testCases: [...get().testCases, testCase] });
    },

    updateTestCase: (id, patch) => {
      refresh({
        testCases: get().testCases.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)),
      });
    },

    removeTestCase: (id) => {
      refresh({
        testCases: get().testCases.filter((tc) => tc.id !== id),
      });
    },

    recompute: (locale) => {
      refresh(locale !== undefined ? { locale } : {});
    },

    hydrateFromCronShare: (shared, locale) => {
      const baseDateIso = shared.b ?? new Date().toISOString();
      const parsedMs = Date.parse(baseDateIso);
      const refDate = Number.isNaN(parsedMs) ? new Date() : new Date(parsedMs);
      refresh({
        expression: shared.e,
        dialect: shared.d,
        primaryTimeZone: shared.tz[0],
        secondaryTimeZone: shared.tz[1],
        baseDateIso,
        heatmapYear: refDate.getUTCFullYear(),
        heatmapMonth: refDate.getUTCMonth() + 1,
        testCases: fromCompactCronTests(shared.c),
        locale,
      });
    },
  };
});

import { create } from 'zustand';
import type { Locale } from '../core/i18n';
import {
  computeRailroadLayout,
  parseRegex,
  type MatchSpan,
  type ParseResult,
  type RailroadDiagramLayout,
  type RegexFlag,
  type RegexTestCase,
  type RegexTestResult,
} from '../core/regex';
import { fromCompactRegexTests, type ShareRegexStateV1 } from '../core/share';
import {
  DEFAULT_MAX_MATCHES,
  DEFAULT_WORKER_TIMEOUT_MS,
  clampWorkerTimeout,
  regexWorkerClient,
} from '../workers';

export const REGEX_PARSE_DEBOUNCE_MS = 80;
export const REGEX_EVAL_DEBOUNCE_MS = 150;

const DEFAULT_PATTERN = '^(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])$';
const DEFAULT_FLAGS = 'gm';
const DEFAULT_SAMPLE_TEXT = '2026-12-03\n2028-02-29\ninvalid-date\n2026-13-45';
const DEFAULT_TEST_CASES: RegexTestCase[] = [
  {
    id: 'rx-1',
    label: 'Valid leap day ISO date',
    input: '2028-02-29',
    assertion: 'EXACT_GROUPS',
    expectedGroups: { year: '2028', month: '02', day: '29' },
  },
  {
    id: 'rx-2',
    label: 'Rejects month 13',
    input: '2026-13-01',
    assertion: 'SHOULD_NOT_MATCH',
  },
];

export type WorkerStatus = 'IDLE' | 'RUNNING' | 'SUCCESS' | 'TIMEOUT' | 'ERROR';

export interface RegexState {
  pattern: string;
  flags: string;
  sampleText: string;
  testCases: RegexTestCase[];
  timeoutMs: number;
  maxMatches: number;
  locale: Locale;
  parseResult: ParseResult;
  layout: RailroadDiagramLayout | null;
  isEvaluating: boolean;
  workerStatus: WorkerStatus;
  workerWarning: string | null;
  durationMs: number | null;
  sampleMatches: MatchSpan[];
  truncated: boolean;
  testResults: RegexTestResult[];
  setPattern: (pattern: string) => void;
  setFlags: (flags: string) => void;
  toggleFlag: (flag: RegexFlag) => void;
  setSampleText: (sampleText: string) => void;
  setTestCases: (testCases: RegexTestCase[]) => void;
  addTestCase: (testCase: RegexTestCase) => void;
  updateTestCase: (id: string, patch: Partial<RegexTestCase>) => void;
  removeTestCase: (id: string) => void;
  setTimeoutMs: (timeoutMs: number) => void;
  rehumanize: (locale: Locale) => void;
  runParseNow: () => ParseResult;
  runEvaluationNow: () => Promise<void>;
  hydrateFromRegexShare: (shared: ShareRegexStateV1, locale: Locale) => void;
  resetRegexTimers: () => void;
}

let parseTimer: ReturnType<typeof setTimeout> | null = null;
let evalTimer: ReturnType<typeof setTimeout> | null = null;
let latestEvalToken = 0;

function clearRegexTimers(): void {
  if (parseTimer !== null) {
    clearTimeout(parseTimer);
    parseTimer = null;
  }
  if (evalTimer !== null) {
    clearTimeout(evalTimer);
    evalTimer = null;
  }
}

function buildParseOutputs(
  pattern: string,
  flags: string,
  locale: Locale,
  previousLayout: RailroadDiagramLayout | null,
): { parseResult: ParseResult; layout: RailroadDiagramLayout | null } {
  const parseResult = parseRegex(pattern, flags, locale);
  if (parseResult.ok) {
    return {
      parseResult,
      layout: computeRailroadLayout(parseResult.ast),
    };
  }
  return {
    parseResult,
    layout: previousLayout,
  };
}

const initialParse = parseRegex(DEFAULT_PATTERN, DEFAULT_FLAGS, 'en');
const initialLayout = initialParse.ok ? computeRailroadLayout(initialParse.ast) : null;

export const useRegexStore = create<RegexState>((set, get) => {
  const scheduleParseAndEval = () => {
    if (parseTimer !== null) {
      clearTimeout(parseTimer);
    }
    parseTimer = setTimeout(() => {
      parseTimer = null;
      get().runParseNow();
    }, REGEX_PARSE_DEBOUNCE_MS);

    if (evalTimer !== null) {
      clearTimeout(evalTimer);
    }
    evalTimer = setTimeout(() => {
      evalTimer = null;
      void get().runEvaluationNow();
    }, REGEX_EVAL_DEBOUNCE_MS);
  };

  const scheduleEvalOnly = () => {
    if (evalTimer !== null) {
      clearTimeout(evalTimer);
    }
    evalTimer = setTimeout(() => {
      evalTimer = null;
      void get().runEvaluationNow();
    }, REGEX_EVAL_DEBOUNCE_MS);
  };

  return {
    pattern: DEFAULT_PATTERN,
    flags: DEFAULT_FLAGS,
    sampleText: DEFAULT_SAMPLE_TEXT,
    testCases: DEFAULT_TEST_CASES,
    timeoutMs: DEFAULT_WORKER_TIMEOUT_MS,
    maxMatches: DEFAULT_MAX_MATCHES,
    locale: 'en',
    parseResult: initialParse,
    layout: initialLayout,
    isEvaluating: false,
    workerStatus: 'IDLE',
    workerWarning: null,
    durationMs: null,
    sampleMatches: [],
    truncated: false,
    testResults: [],

    setPattern: (pattern) => {
      set({ pattern });
      scheduleParseAndEval();
    },

    setFlags: (flags) => {
      set({ flags });
      scheduleParseAndEval();
    },

    toggleFlag: (flag) => {
      const current = get().flags;
      const chars = new Set(current.split('').filter(Boolean));
      if (chars.has(flag)) {
        chars.delete(flag);
      } else {
        // 'u' and 'v' are mutually exclusive in ES2024+
        if (flag === 'u') chars.delete('v');
        if (flag === 'v') chars.delete('u');
        chars.add(flag);
      }
      const order: RegexFlag[] = ['g', 'i', 'm', 's', 'u', 'v'];
      const nextFlags = order.filter((f) => chars.has(f)).join('');
      set({ flags: nextFlags });
      scheduleParseAndEval();
    },

    setSampleText: (sampleText) => {
      set({ sampleText });
      scheduleEvalOnly();
    },

    setTestCases: (testCases) => {
      set({ testCases });
      scheduleEvalOnly();
    },

    addTestCase: (testCase) => {
      set((state) => ({ testCases: [...state.testCases, testCase] }));
      scheduleEvalOnly();
    },

    updateTestCase: (id, patch) => {
      set((state) => ({
        testCases: state.testCases.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)),
      }));
      scheduleEvalOnly();
    },

    removeTestCase: (id) => {
      set((state) => ({
        testCases: state.testCases.filter((tc) => tc.id !== id),
      }));
      scheduleEvalOnly();
    },

    setTimeoutMs: (timeoutMs) => {
      set({ timeoutMs: clampWorkerTimeout(timeoutMs) });
    },

    rehumanize: (locale) => {
      const { pattern, flags, layout } = get();
      const { parseResult, layout: nextLayout } = buildParseOutputs(
        pattern,
        flags,
        locale,
        layout,
      );
      set({ locale, parseResult, layout: nextLayout });
    },

    runParseNow: () => {
      if (parseTimer !== null) {
        clearTimeout(parseTimer);
        parseTimer = null;
      }
      const { pattern, flags, locale, layout } = get();
      const { parseResult, layout: nextLayout } = buildParseOutputs(
        pattern,
        flags,
        locale,
        layout,
      );
      set({ parseResult, layout: nextLayout });
      return parseResult;
    },

    runEvaluationNow: async () => {
      if (evalTimer !== null) {
        clearTimeout(evalTimer);
        evalTimer = null;
      }

      const parsed = get().runParseNow();
      const evalToken = ++latestEvalToken;

      if (!parsed.ok) {
        set({
          isEvaluating: false,
          workerStatus: 'ERROR',
          workerWarning: parsed.error.message,
          sampleMatches: [],
          truncated: false,
          testResults: [],
        });
        return;
      }

      const { pattern, flags, sampleText, testCases, timeoutMs, maxMatches } = get();
      set({ isEvaluating: true, workerStatus: 'RUNNING', workerWarning: null });

      const response = await regexWorkerClient.evaluate({
        pattern,
        flags,
        sampleText,
        testCases,
        timeoutMs,
        maxMatches,
      });

      if (evalToken !== latestEvalToken) {
        return;
      }

      switch (response.status) {
        case 'SUCCESS':
          set({
            isEvaluating: false,
            workerStatus: 'SUCCESS',
            workerWarning: null,
            durationMs: response.durationMs,
            sampleMatches: response.sampleMatches,
            truncated: response.truncated,
            testResults: response.testResults,
          });
          break;
        case 'TIMEOUT':
          set({
            isEvaluating: false,
            workerStatus: 'TIMEOUT',
            workerWarning: response.warning,
            durationMs: response.timeoutMs,
            sampleMatches: [],
            truncated: false,
            testResults: [],
          });
          break;
        case 'ERROR':
          set({
            isEvaluating: false,
            workerStatus: 'ERROR',
            workerWarning: response.error,
            sampleMatches: [],
            truncated: false,
            testResults: [],
          });
          break;
        case 'CANCELLED':
          break;
      }
    },

    hydrateFromRegexShare: (shared, locale) => {
      clearRegexTimers();
      const testCases = fromCompactRegexTests(shared.c);
      const { parseResult, layout } = buildParseOutputs(shared.p, shared.f, locale, null);
      set({
        pattern: shared.p,
        flags: shared.f,
        sampleText: shared.t,
        testCases,
        locale,
        parseResult,
        layout,
        sampleMatches: [],
        testResults: [],
        workerWarning: null,
      });
    },

    resetRegexTimers: () => {
      clearRegexTimers();
    },
  };
});

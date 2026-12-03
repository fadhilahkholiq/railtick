import type { MatchSpan, RegexTestCase, RegexTestResult } from '../core/regex';

export type WorkerRequest = {
  type: 'EVALUATE_REGEX';
  requestId: number;
  pattern: string;
  flags: string;
  sampleText: string;
  testCases: RegexTestCase[];
  maxMatches: number;
};

export type WorkerResponse =
  | {
      type: 'EVALUATE_RESULT';
      requestId: number;
      durationMs: number;
      sampleMatches: MatchSpan[];
      truncated: boolean;
      testResults: RegexTestResult[];
    }
  | {
      type: 'EVALUATE_ERROR';
      requestId: number;
      error: string;
    };

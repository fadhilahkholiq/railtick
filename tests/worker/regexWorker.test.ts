import { describe, expect, it, vi } from 'vitest';
import { evaluateRegexRequest } from '../../src/workers/evaluator';
import {
  RegexWorkerClient,
  clampWorkerTimeout,
  type WorkerLike,
} from '../../src/workers/regexWorkerClient';
import type { WorkerRequest, WorkerResponse } from '../../src/workers/protocol';

describe('evaluateRegexRequest (worker execution logic)', () => {
  it('guards against zero-length infinite loops (/a*/g) including surrogate pairs', () => {
    const res = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 1,
      pattern: 'a*',
      flags: 'g',
      sampleText: 'aba',
      testCases: [],
      maxMatches: 500,
    });

    expect(res.type).toBe('EVALUATE_RESULT');
    if (res.type !== 'EVALUATE_RESULT') return;
    expect(res.truncated).toBe(false);
    expect(res.sampleMatches.map((m) => [m.start, m.end, m.text])).toEqual([
      [0, 1, 'a'],
      [1, 1, ''],
      [2, 3, 'a'],
      [3, 3, ''],
    ]);

    const unicodeRes = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 2,
      pattern: 'a*',
      flags: 'gu',
      sampleText: '🚀a',
      testCases: [],
      maxMatches: 500,
    });
    expect(unicodeRes.type).toBe('EVALUATE_RESULT');
    if (unicodeRes.type === 'EVALUATE_RESULT') {
      expect(unicodeRes.sampleMatches.length).toBeGreaterThan(0);
    }
  });

  it('caps matches accurately at maxMatches and flags truncated only when exceeded', () => {
    const exact = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 3,
      pattern: 'a',
      flags: 'g',
      sampleText: 'aaaaa',
      testCases: [],
      maxMatches: 5,
    });
    expect(exact.type).toBe('EVALUATE_RESULT');
    if (exact.type === 'EVALUATE_RESULT') {
      expect(exact.sampleMatches).toHaveLength(5);
      expect(exact.truncated).toBe(false);
    }

    const capped = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 4,
      pattern: 'a',
      flags: 'g',
      sampleText: 'aaaaaa',
      testCases: [],
      maxMatches: 5,
    });
    expect(capped.type).toBe('EVALUATE_RESULT');
    if (capped.type === 'EVALUATE_RESULT') {
      expect(capped.sampleMatches).toHaveLength(5);
      expect(capped.truncated).toBe(true);
    }
  });

  it('evaluates SHOULD_MATCH, SHOULD_NOT_MATCH, and EXACT_GROUPS assertions', () => {
    const res = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 5,
      pattern: '^(?<year>\\d{4})-(?<month>\\d{2})(?:-(?<day>\\d{2}))?$',
      flags: '',
      sampleText: '2026-12-03',
      testCases: [
        {
          id: 'tc-1',
          label: 'Matches full date',
          input: '2026-12-03',
          assertion: 'SHOULD_MATCH',
        },
        {
          id: 'tc-2',
          label: 'Rejects invalid string',
          input: 'nope',
          assertion: 'SHOULD_NOT_MATCH',
        },
        {
          id: 'tc-3',
          label: 'Captures named and numbered groups',
          input: '2026-12',
          assertion: 'EXACT_GROUPS',
          expectedGroups: {
            '1': '2026',
            year: '2026',
            month: '12',
            day: undefined,
          },
        },
        {
          id: 'tc-4',
          label: 'Detects group mismatch',
          input: '2026-12-03',
          assertion: 'EXACT_GROUPS',
          expectedGroups: {
            year: '2028',
          },
        },
      ],
      maxMatches: 500,
    });

    expect(res.type).toBe('EVALUATE_RESULT');
    if (res.type !== 'EVALUATE_RESULT') return;
    expect(res.testResults.map((r) => r.passed)).toEqual([true, true, true, false]);
    expect(res.testResults[3]?.message).toContain('year');
  });

  it('returns EVALUATE_ERROR for invalid runtime regex', () => {
    const res = evaluateRegexRequest({
      type: 'EVALUATE_REGEX',
      requestId: 6,
      pattern: '(unclosed',
      flags: '',
      sampleText: 'abc',
      testCases: [],
      maxMatches: 500,
    });
    expect(res.type).toBe('EVALUATE_ERROR');
  });
});

describe('RegexWorkerClient (ReDoS watchdog & worker lifecycle)', () => {
  it('clamps watchdog timeout to [50, 1000]ms', () => {
    expect(clampWorkerTimeout(10)).toBe(50);
    expect(clampWorkerTimeout(350)).toBe(350);
    expect(clampWorkerTimeout(5000)).toBe(1000);
    expect(clampWorkerTimeout(Number.NaN)).toBe(350);
  });

  it('terminates hung worker on ReDoS timeout, respawns cleanly, and recovers on next request', async () => {
    vi.useFakeTimers();
    const instances: Array<{
      worker: WorkerLike;
      terminated: boolean;
      requests: WorkerRequest[];
    }> = [];

    let workerIdx = 0;
    const client = new RegexWorkerClient(() => {
      const idx = ++workerIdx;
      const record: {
        worker: WorkerLike;
        terminated: boolean;
        requests: WorkerRequest[];
      } = {
        terminated: false,
        requests: [],
        worker: {
          onmessage: null,
          onerror: null,
          postMessage(req) {
            record.requests.push(req);
            // Worker #1 simulates catastrophic ReDoS hang (never responds).
            // Worker #2 responds normally on microtask.
            if (idx >= 2) {
              const resp = evaluateRegexRequest(req);
              queueMicrotask(() => {
                record.worker.onmessage?.({ data: resp } as MessageEvent<WorkerResponse>);
              });
            }
          },
          terminate() {
            record.terminated = true;
          },
        },
      };
      instances.push(record);
      return record.worker;
    });

    const timeoutPromise = client.evaluate({
      pattern: '(a+)+$',
      flags: '',
      sampleText: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaa!',
      testCases: [],
      timeoutMs: 120,
    });

    await vi.advanceTimersByTimeAsync(125);
    const timeoutResult = await timeoutPromise;

    expect(timeoutResult.status).toBe('TIMEOUT');
    if (timeoutResult.status === 'TIMEOUT') {
      expect(timeoutResult.timeoutMs).toBe(120);
      expect(timeoutResult.warning).toContain('ReDoS');
    }
    expect(instances[0]?.terminated).toBe(true);
    // Clean worker respawned eagerly
    expect(instances.length).toBe(2);

    const recoveryPromise = client.evaluate({
      pattern: 'hello',
      flags: 'g',
      sampleText: 'hello world',
      testCases: [],
      timeoutMs: 120,
    });
    await vi.advanceTimersByTimeAsync(0);
    const recoveryResult = await recoveryPromise;

    expect(recoveryResult.status).toBe('SUCCESS');
    if (recoveryResult.status === 'SUCCESS') {
      expect(recoveryResult.sampleMatches).toHaveLength(1);
    }

    client.dispose();
    vi.useRealTimers();
  });

  it('cancels and terminates an in-flight request when superseded by newer input', async () => {
    const terminatedFlags: boolean[] = [];
    let spawnCount = 0;

    const client = new RegexWorkerClient(() => {
      const id = ++spawnCount;
      let isTerminated = false;
      const worker: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage(req) {
          if (id === 2) {
            const resp = evaluateRegexRequest(req);
            queueMicrotask(() => {
              if (!isTerminated) {
                worker.onmessage?.({ data: resp } as MessageEvent<WorkerResponse>);
              }
            });
          }
        },
        terminate() {
          isTerminated = true;
          terminatedFlags.push(true);
        },
      };
      return worker;
    });

    const first = client.evaluate({
      pattern: 'slow',
      flags: '',
      sampleText: 'slow',
      testCases: [],
      timeoutMs: 500,
    });

    const second = client.evaluate({
      pattern: 'fast',
      flags: '',
      sampleText: 'fast',
      testCases: [],
      timeoutMs: 500,
    });

    const [firstRes, secondRes] = await Promise.all([first, second]);
    expect(firstRes.status).toBe('CANCELLED');
    expect(secondRes.status).toBe('SUCCESS');
    expect(terminatedFlags.length).toBe(1);

    client.dispose();
  });
});

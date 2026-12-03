import type { MatchSpan, RegexTestCase, RegexTestResult } from '../core/regex';
import type { WorkerRequest, WorkerResponse } from './protocol';

export const DEFAULT_WORKER_TIMEOUT_MS = 350;
export const MIN_WORKER_TIMEOUT_MS = 50;
export const MAX_WORKER_TIMEOUT_MS = 1000;
export const DEFAULT_MAX_MATCHES = 500;

export interface WorkerLike {
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage: (message: WorkerRequest) => void;
  terminate: () => void;
}

export type WorkerFactory = () => WorkerLike;

export interface EvaluateRegexParams {
  pattern: string;
  flags: string;
  sampleText: string;
  testCases: RegexTestCase[];
  maxMatches?: number;
  timeoutMs?: number;
}

export type RegexClientEvaluationResult =
  | {
      status: 'SUCCESS';
      requestId: number;
      durationMs: number;
      sampleMatches: MatchSpan[];
      truncated: boolean;
      testResults: RegexTestResult[];
    }
  | {
      status: 'TIMEOUT';
      requestId: number;
      timeoutMs: number;
      warning: string;
    }
  | {
      status: 'ERROR';
      requestId: number;
      error: string;
    }
  | {
      status: 'CANCELLED';
      requestId: number;
    };

interface PendingRequest {
  requestId: number;
  timeoutId: ReturnType<typeof setTimeout>;
  resolve: (result: RegexClientEvaluationResult) => void;
}

function defaultWorkerFactory(): WorkerLike {
  return new Worker(new URL('./regex.worker.ts', import.meta.url), {
    type: 'module',
  }) as unknown as WorkerLike;
}

export function clampWorkerTimeout(timeoutMs: number): number {
  if (!Number.isFinite(timeoutMs)) {
    return DEFAULT_WORKER_TIMEOUT_MS;
  }
  return Math.min(MAX_WORKER_TIMEOUT_MS, Math.max(MIN_WORKER_TIMEOUT_MS, Math.round(timeoutMs)));
}

export class RegexWorkerClient {
  private readonly createWorker: WorkerFactory;
  private worker: WorkerLike | null = null;
  private currentRequestId = 0;
  private pending: PendingRequest | null = null;

  constructor(workerFactory: WorkerFactory = defaultWorkerFactory) {
    this.createWorker = workerFactory;
  }

  private ensureWorker(): WorkerLike {
    if (this.worker) {
      return this.worker;
    }
    const instance = this.createWorker();
    instance.onmessage = (event) => {
      this.handleWorkerMessage(event.data);
    };
    instance.onerror = (event) => {
      this.handleWorkerError(event.message || 'Regex worker crashed during execution.');
    };
    this.worker = instance;
    return instance;
  }

  private terminateAndClearWorker(): void {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }

  private handleWorkerMessage(response: WorkerResponse): void {
    const active = this.pending;
    if (!active || response.requestId !== active.requestId) {
      return;
    }

    clearTimeout(active.timeoutId);
    this.pending = null;

    if (response.type === 'EVALUATE_ERROR') {
      active.resolve({
        status: 'ERROR',
        requestId: response.requestId,
        error: response.error,
      });
      return;
    }

    active.resolve({
      status: 'SUCCESS',
      requestId: response.requestId,
      durationMs: response.durationMs,
      sampleMatches: response.sampleMatches,
      truncated: response.truncated,
      testResults: response.testResults,
    });
  }

  private handleWorkerError(message: string): void {
    const active = this.pending;
    this.terminateAndClearWorker();
    if (!active) {
      return;
    }
    clearTimeout(active.timeoutId);
    this.pending = null;
    active.resolve({
      status: 'ERROR',
      requestId: active.requestId,
      error: message,
    });
  }

  public evaluate(params: EvaluateRegexParams): Promise<RegexClientEvaluationResult> {
    // Superseding an in-flight request terminates the busy worker immediately and respawns cleanly
    if (this.pending) {
      const stale = this.pending;
      clearTimeout(stale.timeoutId);
      this.pending = null;
      this.terminateAndClearWorker();
      stale.resolve({
        status: 'CANCELLED',
        requestId: stale.requestId,
      });
    }

    const requestId = ++this.currentRequestId;
    const timeoutMs = clampWorkerTimeout(params.timeoutMs ?? DEFAULT_WORKER_TIMEOUT_MS);
    const maxMatches = params.maxMatches ?? DEFAULT_MAX_MATCHES;

    return new Promise<RegexClientEvaluationResult>((resolve) => {
      const timeoutId = setTimeout(() => {
        const active = this.pending;
        if (!active || active.requestId !== requestId) {
          return;
        }
        this.pending = null;
        this.terminateAndClearWorker();
        // Respawn a clean worker eagerly so the next evaluation starts warm
        this.ensureWorker();
        resolve({
          status: 'TIMEOUT',
          requestId,
          timeoutMs,
          warning: `Regex execution exceeded ${timeoutMs}ms watchdog limit (possible catastrophic backtracking / ReDoS) and the worker was terminated.`,
        });
      }, timeoutMs);

      this.pending = { requestId, timeoutId, resolve };

      try {
        const worker = this.ensureWorker();
        const request: WorkerRequest = {
          type: 'EVALUATE_REGEX',
          requestId,
          pattern: params.pattern,
          flags: params.flags,
          sampleText: params.sampleText,
          testCases: params.testCases,
          maxMatches,
        };
        worker.postMessage(request);
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        this.pending = null;
        this.terminateAndClearWorker();
        resolve({
          status: 'ERROR',
          requestId,
          error: err instanceof Error ? err.message : 'Failed to dispatch regex worker request.',
        });
      }
    });
  }

  public dispose(): void {
    if (this.pending) {
      const active = this.pending;
      clearTimeout(active.timeoutId);
      this.pending = null;
      active.resolve({
        status: 'CANCELLED',
        requestId: active.requestId,
      });
    }
    this.terminateAndClearWorker();
  }
}

export const regexWorkerClient = new RegexWorkerClient();

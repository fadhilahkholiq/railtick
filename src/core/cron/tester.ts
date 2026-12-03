import { createCronInstance } from './simulator';
import type { CronDialect, CronTestCase, CronTestResult } from './types';

export interface EvaluateCronAssertionsOptions {
  expression: string;
  dialect: CronDialect;
  testCases: CronTestCase[];
}

export function evaluateCronAssertions(
  options: EvaluateCronAssertionsOptions,
): CronTestResult[] {
  const { expression, dialect, testCases } = options;
  const granularityMs = dialect === 'quartz' ? 1000 : 60_000;

  return testCases.map((testCase) => {
    const targetMs = Date.parse(testCase.isoTimestamp);
    if (Number.isNaN(targetMs)) {
      return {
        testId: testCase.id,
        passed: false,
        actualTriggered: false,
        evaluatedAtIso: testCase.isoTimestamp,
        message: `Invalid ISO timestamp "${testCase.isoTimestamp}".`,
      };
    }

    try {
      const cron = createCronInstance(expression, dialect, testCase.timezone);
      const probeStart = new Date(targetMs - granularityMs);
      const next = cron.nextRun(probeStart);
      const actualTriggered = next !== null && next.getTime() === targetMs;

      const passed =
        testCase.expectation === 'SHOULD_TRIGGER'
          ? actualTriggered
          : !actualTriggered;

      const nearestDate = actualTriggered
        ? next
        : cron.nextRun(new Date(targetMs)) ?? next;
      const nearestRunIso = nearestDate ? nearestDate.toISOString() : undefined;

      return {
        testId: testCase.id,
        passed,
        actualTriggered,
        evaluatedAtIso: new Date(targetMs).toISOString(),
        ...(nearestRunIso !== undefined ? { nearestRunIso } : {}),
        ...(passed
          ? {}
          : {
              message:
                testCase.expectation === 'SHOULD_TRIGGER'
                  ? `Expected schedule to trigger at ${testCase.isoTimestamp} (${testCase.timezone}), but nearest run was ${nearestRunIso ?? 'none'}.`
                  : `Expected schedule to skip ${testCase.isoTimestamp} (${testCase.timezone}), but it triggered.`,
            }),
      };
    } catch (err: unknown) {
      return {
        testId: testCase.id,
        passed: false,
        actualTriggered: false,
        evaluatedAtIso: new Date(targetMs).toISOString(),
        message: err instanceof Error ? err.message : 'Cron evaluation error.',
      };
    }
  });
}

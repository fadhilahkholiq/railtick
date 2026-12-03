import type { MatchSpan, RegexTestCase, RegexTestResult } from '../core/regex';
import type { WorkerRequest, WorkerResponse } from './protocol';

function collectMatches(
  regex: RegExp,
  input: string,
  maxMatches: number,
): { matches: MatchSpan[]; truncated: boolean } {
  const safeCap = Math.max(1, maxMatches);
  const matcher = new RegExp(regex.source, regex.flags);
  const matches: MatchSpan[] = [];
  let truncated = false;

  if (!matcher.global && !matcher.sticky) {
    const single = matcher.exec(input);
    if (single) {
      matches.push({
        start: single.index,
        end: single.index + single[0].length,
        text: single[0],
        groups: single.groups ? { ...single.groups } : {},
        indexedGroups: single.slice(1),
      });
    }
    return { matches, truncated: false };
  }

  const unicodeMode = matcher.unicode || matcher.flags.includes('v');
  let match: RegExpExecArray | null;
  while ((match = matcher.exec(input)) !== null) {
    if (matches.length >= safeCap) {
      truncated = true;
      break;
    }

    matches.push({
      start: match.index,
      end: match.index + match[0].length,
      text: match[0],
      groups: match.groups ? { ...match.groups } : {},
      indexedGroups: match.slice(1),
    });

    // Zero-length infinite-loop guard (e.g. /a*/g)
    if (match[0].length === 0) {
      if (matcher.lastIndex >= input.length) {
        break;
      }
      if (unicodeMode) {
        const cp = input.codePointAt(matcher.lastIndex);
        matcher.lastIndex += cp !== undefined && cp > 0xffff ? 2 : 1;
      } else {
        matcher.lastIndex += 1;
      }
    }
  }

  return { matches, truncated };
}

function evaluateSingleTestCase(
  regex: RegExp,
  testCase: RegexTestCase,
  maxMatches: number,
): RegexTestResult {
  const { matches } = collectMatches(regex, testCase.input, maxMatches);
  const actualMatched = matches.length > 0;

  if (testCase.assertion === 'SHOULD_MATCH') {
    return {
      testId: testCase.id,
      passed: actualMatched,
      status: actualMatched ? 'PASS' : 'FAIL',
      actualMatched,
      matches,
      ...(actualMatched ? {} : { message: 'Expected pattern to match input, but no match was found.' }),
    };
  }

  if (testCase.assertion === 'SHOULD_NOT_MATCH') {
    return {
      testId: testCase.id,
      passed: !actualMatched,
      status: !actualMatched ? 'PASS' : 'FAIL',
      actualMatched,
      matches,
      ...(actualMatched ? { message: 'Expected pattern NOT to match input, but a match was found.' } : {}),
    };
  }

  // EXACT_GROUPS assertion checks first match's numbered & named capture groups
  const firstMatch = matches[0];
  if (!firstMatch) {
    return {
      testId: testCase.id,
      passed: false,
      status: 'FAIL',
      actualMatched: false,
      matches,
      message: 'Expected pattern to match and capture groups, but no match was found.',
    };
  }

  const expectedEntries = Object.entries(testCase.expectedGroups ?? {});
  const mismatches: string[] = [];

  for (const [key, expectedValue] of expectedEntries) {
    let actualValue: string | undefined;
    if (/^\d+$/.test(key)) {
      const idx = Number(key);
      actualValue = idx === 0 ? firstMatch.text : firstMatch.indexedGroups[idx - 1];
    } else {
      actualValue = firstMatch.groups[key];
    }

    if (actualValue !== expectedValue) {
      mismatches.push(
        `group "${key}": expected ${JSON.stringify(expectedValue)}, got ${JSON.stringify(actualValue)}`,
      );
    }
  }

  const passed = mismatches.length === 0;
  return {
    testId: testCase.id,
    passed,
    status: passed ? 'PASS' : 'FAIL',
    actualMatched: true,
    matches,
    ...(passed ? {} : { message: mismatches.join('; ') }),
  };
}

export function evaluateRegexRequest(request: WorkerRequest): WorkerResponse {
  const startedAt = performance.now();

  let compiled: RegExp;
  try {
    compiled = new RegExp(request.pattern, request.flags);
  } catch (err: unknown) {
    return {
      type: 'EVALUATE_ERROR',
      requestId: request.requestId,
      error: err instanceof Error ? err.message : 'Invalid regular expression',
    };
  }

  const { matches: sampleMatches, truncated } = collectMatches(
    compiled,
    request.sampleText,
    request.maxMatches,
  );

  const testResults = request.testCases.map((tc) =>
    evaluateSingleTestCase(compiled, tc, request.maxMatches),
  );

  const durationMs = Math.max(0, performance.now() - startedAt);
  return {
    type: 'EVALUATE_RESULT',
    requestId: request.requestId,
    durationMs,
    sampleMatches,
    truncated,
    testResults,
  };
}

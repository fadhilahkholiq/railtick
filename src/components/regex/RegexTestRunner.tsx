import { useMemo } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { MatchSpan, RegexTestAssertion, RegexTestCase } from '../../core/regex';
import { useRegexStore, useWorkspaceStore } from '../../store';
import { SelectField } from '../shared';

interface TextSegment {
  key: string;
  text: string;
  matchIndex: number | null;
  zeroLengthCount: number;
}

function buildHighlightedSegments(
  sampleText: string,
  matches: MatchSpan[],
): TextSegment[] {
  if (matches.length === 0) {
    return [{ key: 'plain-0', text: sampleText, matchIndex: null, zeroLengthCount: 0 }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i];
    if (!m) continue;

    if (m.start > cursor) {
      segments.push({
        key: `plain-${cursor}-${m.start}`,
        text: sampleText.slice(cursor, m.start),
        matchIndex: null,
        zeroLengthCount: 0,
      });
      cursor = m.start;
    }

    if (m.end === m.start) {
      segments.push({
        key: `zero-${i}-${m.start}`,
        text: '',
        matchIndex: i,
        zeroLengthCount: 1,
      });
      continue;
    }

    const effectiveStart = Math.max(cursor, m.start);
    if (m.end > effectiveStart) {
      segments.push({
        key: `match-${i}-${effectiveStart}-${m.end}`,
        text: sampleText.slice(effectiveStart, m.end),
        matchIndex: i,
        zeroLengthCount: 0,
      });
      cursor = m.end;
    }
  }

  if (cursor < sampleText.length) {
    segments.push({
      key: `tail-${cursor}`,
      text: sampleText.slice(cursor),
      matchIndex: null,
      zeroLengthCount: 0,
    });
  }

  return segments;
}

function GroupExpectationsEditor({
  testCase,
  onChange,
  locale,
}: {
  testCase: RegexTestCase;
  onChange: (groups: Record<string, string | undefined>) => void;
  locale: 'en' | 'id';
}) {
  const entries = Object.entries(testCase.expectedGroups ?? {});

  const updateKey = (oldKey: string, newKey: string) => {
    const next: Record<string, string | undefined> = {};
    for (const [k, v] of entries) {
      if (k === oldKey) {
        if (newKey.length > 0) next[newKey] = v;
      } else {
        next[k] = v;
      }
    }
    onChange(next);
  };

  const updateValue = (key: string, val: string) => {
    onChange({ ...(testCase.expectedGroups ?? {}), [key]: val });
  };

  const removeEntry = (key: string) => {
    const next: Record<string, string | undefined> = {};
    for (const [k, v] of entries) {
      if (k !== key) next[k] = v;
    }
    onChange(next);
  };

  const addEntry = () => {
    const nextIdx = entries.length + 1;
    onChange({ ...(testCase.expectedGroups ?? {}), [`${nextIdx}`]: '' });
  };

  return (
    <div className="mt-xs pl-md border-l border-hairline space-y-xs">
      <div className="flex items-center justify-between">
        <span className="text-caption-md text-mute">
          {locale === 'id' ? 'Ekspektasi Grup (indeks atau nama):' : 'Expected Groups (index or name):'}
        </span>
        <button
          type="button"
          onClick={addEntry}
          className="inline-flex items-center gap-xs px-sm py-[1px] rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-caption-md text-ink cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>{locale === 'id' ? 'Grup' : 'Group'}</span>
        </button>
      </div>

      {entries.map(([key, val], idx) => (
        <div key={`${key}-${idx}`} className="flex items-center gap-xs">
          <input
            type="text"
            value={key}
            aria-label="Group key"
            placeholder="year or 1"
            onChange={(e) => {
              updateKey(key, e.target.value);
            }}
            className="w-[92px] sm:w-[120px] h-[34px] px-sm rounded-sm border border-hairline bg-surface-soft focus:bg-canvas focus:border-ink text-caption-md outline-none"
          />
          <span className="text-mute">=</span>
          <input
            type="text"
            value={val ?? ''}
            aria-label="Expected group value"
            placeholder="expected value"
            onChange={(e) => {
              updateValue(key, e.target.value);
            }}
            className="flex-1 min-w-0 h-[32px] px-sm rounded-sm border border-hairline bg-surface-soft focus:bg-canvas focus:border-ink text-caption-md outline-none"
          />
          <button
            type="button"
            aria-label="Remove group expectation"
            onClick={() => {
              removeEntry(key);
            }}
            className="p-xs rounded-sm border border-hairline hover:bg-surface-card text-mute hover:text-danger cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function RegexTestRunner() {
  const sampleText = useRegexStore((s) => s.sampleText);
  const testCases = useRegexStore((s) => s.testCases);
  const timeoutMs = useRegexStore((s) => s.timeoutMs);
  const isEvaluating = useRegexStore((s) => s.isEvaluating);
  const workerStatus = useRegexStore((s) => s.workerStatus);
  const workerWarning = useRegexStore((s) => s.workerWarning);
  const durationMs = useRegexStore((s) => s.durationMs);
  const sampleMatches = useRegexStore((s) => s.sampleMatches);
  const truncated = useRegexStore((s) => s.truncated);
  const testResults = useRegexStore((s) => s.testResults);

  const setSampleText = useRegexStore((s) => s.setSampleText);
  const setTimeoutMs = useRegexStore((s) => s.setTimeoutMs);
  const addTestCase = useRegexStore((s) => s.addTestCase);
  const updateTestCase = useRegexStore((s) => s.updateTestCase);
  const removeTestCase = useRegexStore((s) => s.removeTestCase);

  const locale = useWorkspaceStore((s) => s.locale);

  const segments = useMemo(
    () => buildHighlightedSegments(sampleText, sampleMatches),
    [sampleText, sampleMatches],
  );

  const resultById = useMemo(() => {
    const map = new Map(testResults.map((r) => [r.testId, r]));
    return map;
  }, [testResults]);

  const handleAddTestCase = () => {
    const id = `rx-${Date.now().toString(36)}`;
    addTestCase({
      id,
      label: locale === 'id' ? 'Kasus uji baru' : 'New assertion',
      input: '',
      assertion: 'SHOULD_MATCH',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg">
      {/* Left: Live Match Playground */}
      <section
        aria-label="Live Match Playground"
        className="border border-hairline rounded-sm bg-canvas flex flex-col min-w-0"
      >
        <div className="px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <span className="text-heading-md font-bold text-ink">
              [+] {locale === 'id' ? 'Teks Uji Langsung' : 'Live Test String'}
            </span>
            <span className="px-sm py-[1px] rounded-sm bg-surface-dark text-on-dark text-caption-md">
              {sampleMatches.length} {locale === 'id' ? 'cocok' : 'matches'}
            </span>
            {truncated && (
              <span className="px-sm py-[1px] rounded-sm border border-warning text-warning-active text-caption-md">
                {locale === 'id' ? 'Dibatasi 500 kecocokan' : 'Capped at 500 matches'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-md text-caption-md text-mute">
            <label className="inline-flex items-center gap-xs">
              <span>{locale === 'id' ? 'Batas ReDoS:' : 'Watchdog:'}</span>
              <input
                type="range"
                min={100}
                max={1000}
                step={50}
                value={timeoutMs}
                aria-label="Worker watchdog timeout in milliseconds"
                onChange={(e) => {
                  setTimeoutMs(Number(e.target.value));
                }}
                className="w-[84px] accent-ink cursor-pointer"
              />
              <span className="text-ink font-medium w-[48px] text-right">{timeoutMs}ms</span>
            </label>
            {durationMs !== null && (
              <span className="text-ash">
                {isEvaluating ? '...' : `${durationMs.toFixed(1)}ms`}
              </span>
            )}
          </div>
        </div>

        {workerStatus === 'TIMEOUT' && workerWarning && (
          <div
            role="alert"
            className="mx-lg mt-md px-md py-sm rounded-sm border border-danger bg-surface-soft text-danger text-caption-md flex items-start gap-sm"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-[3px]" />
            <div>
              <p className="font-bold">
                {locale === 'id' ? 'Peringatan Timeout ReDoS' : 'ReDoS Timeout Guard Triggered'}
              </p>
              <p className="text-body">{workerWarning}</p>
            </div>
          </div>
        )}

        <div className="p-md sm:p-lg space-y-md">
          <textarea
            value={sampleText}
            onChange={(e) => {
              setSampleText(e.target.value);
            }}
            rows={4}
            aria-label="Sample input text"
            placeholder={
              locale === 'id'
                ? 'Masukkan teks uji di sini'
                : 'Enter sample text to test matches'
            }
            className="w-full p-md rounded-sm border border-hairline bg-surface-soft focus:bg-canvas focus:border-ink text-body-md outline-none resize-y"
          />

          <div className="space-y-xs">
            <span className="text-caption-md font-medium text-mute">
              {locale === 'id' ? 'Pratinjau Sorotan:' : 'Match Highlights:'}
            </span>
            <pre className="p-md rounded-sm border border-hairline bg-surface-soft text-body-md whitespace-pre-wrap break-words min-h-[72px] max-h-[200px] overflow-auto">
              {segments.map((seg) => {
                if (seg.zeroLengthCount > 0) {
                  return (
                    <span
                      key={seg.key}
                      title={`Zero-length match #${(seg.matchIndex ?? 0) + 1}`}
                      className="inline-block w-[2px] h-[1.1em] align-middle bg-warning mx-[1px]"
                    />
                  );
                }
                if (seg.matchIndex !== null) {
                  const altStyle =
                    seg.matchIndex % 2 === 0
                      ? 'bg-accent/15 border-b-2 border-accent'
                      : 'bg-success/20 border-b-2 border-success';
                  return (
                    <mark
                      key={seg.key}
                      title={`Match #${seg.matchIndex + 1}`}
                      className={`text-ink rounded-[2px] ${altStyle}`}
                    >
                      {seg.text}
                    </mark>
                  );
                }
                return <span key={seg.key}>{seg.text}</span>;
              })}
            </pre>
          </div>

          {sampleMatches.length > 0 && (
            <div className="space-y-xs">
              <span className="text-caption-md font-medium text-mute">
                {locale === 'id' ? 'Grup Tangkapan:' : 'Captured Matches:'}
              </span>
              <div className="max-h-[140px] overflow-auto border border-hairline rounded-sm divide-y divide-hairline">
                {sampleMatches.slice(0, 20).map((m, idx) => {
                  const namedEntries = Object.entries(m.groups);
                  return (
                    <div
                      key={`m-${idx}-${m.start}-${m.end}`}
                      className="px-md py-xs text-caption-md flex flex-wrap items-center gap-sm bg-canvas"
                    >
                      <span className="font-bold text-mute">#{idx + 1}</span>
                      <code className="px-xs rounded-sm bg-surface-card text-ink">
                        {JSON.stringify(m.text)}
                      </code>
                      <span className="text-ash">
                        [{m.start}..{m.end}]
                      </span>
                      {namedEntries.map(([gName, gVal]) => (
                        <span
                          key={gName}
                          className="px-xs rounded-sm border border-hairline bg-surface-soft text-body"
                        >
                          {gName}=<code>{gVal ?? 'undefined'}</code>
                        </span>
                      ))}
                      {namedEntries.length === 0 &&
                        m.indexedGroups.map((gVal, gIdx) => (
                          <span
                            key={`idx-${gIdx + 1}`}
                            className="px-xs rounded-sm border border-hairline bg-surface-soft text-body"
                          >
                            ${gIdx + 1}=<code>{gVal ?? 'undefined'}</code>
                          </span>
                        ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Right: Unit Test Assertions */}
      <section
        aria-label="Unit Test Assertions"
        className="border border-hairline rounded-sm bg-canvas flex flex-col min-w-0"
      >
        <div className="px-md sm:px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
          <span className="text-heading-md font-bold text-ink">
            [+] {locale === 'id' ? 'Asersi Unit Test' : 'Unit Test Assertions'}
          </span>
          <button
            type="button"
            onClick={handleAddTestCase}
            className="inline-flex items-center gap-xs h-[34px] px-md rounded-sm bg-primary text-on-primary hover:bg-ink-deep text-caption-md font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{locale === 'id' ? 'Tambah Tes' : 'Add Test'}</span>
          </button>
        </div>

        <div className="p-md sm:p-lg space-y-md max-h-[480px] overflow-auto">
          {testCases.length === 0 ? (
            <p className="text-caption-md text-mute">
              {locale === 'id'
                ? 'Belum ada kasus uji. Klik "Tambah Tes" untuk menambahkan asersi.'
                : 'No assertions yet. Click "Add Test" to create one.'}
            </p>
          ) : (
            testCases.map((tc) => {
              const result = resultById.get(tc.id);
              const badgeClass = !result
                ? 'bg-surface-card text-mute border-hairline'
                : result.passed
                  ? 'bg-success/15 text-ink border-success'
                  : 'bg-danger/15 text-danger border-danger';
              const badgeLabel = !result ? 'PENDING' : result.status;

              return (
                <div
                  key={tc.id}
                  className="p-md rounded-sm border border-hairline bg-surface-soft space-y-sm"
                >
                  <div className="flex items-center justify-between gap-sm">
                    <input
                      type="text"
                      value={tc.label}
                      aria-label="Test case label"
                      onChange={(e) => {
                        updateTestCase(tc.id, { label: e.target.value });
                      }}
                      className="flex-1 min-w-0 h-[32px] px-sm rounded-sm border border-hairline bg-canvas text-caption-md font-bold text-ink outline-none focus:border-ink"
                    />
                    <span
                      className={`px-sm py-[1px] rounded-sm border text-caption-md font-bold shrink-0 ${badgeClass}`}
                    >
                      {badgeLabel}
                    </span>
                    <button
                      type="button"
                      aria-label="Delete test case"
                      onClick={() => {
                        removeTestCase(tc.id);
                      }}
                      className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-mute hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-xs">
                    <input
                      type="text"
                      value={tc.input}
                      aria-label="Test case input string"
                      placeholder={locale === 'id' ? 'Input string uji' : 'Test input string'}
                      onChange={(e) => {
                        updateTestCase(tc.id, { input: e.target.value });
                      }}
                      className="flex-1 min-w-0 h-[36px] px-sm rounded-sm border border-hairline bg-canvas text-caption-md text-ink outline-none focus:border-ink"
                    />
                    <SelectField
                      value={tc.assertion}
                      aria-label="Test assertion mode"
                      onChange={(e) => {
                        const nextAssertion = e.target.value as RegexTestAssertion;
                        updateTestCase(tc.id, {
                          assertion: nextAssertion,
                          ...(nextAssertion === 'EXACT_GROUPS' && !tc.expectedGroups
                            ? { expectedGroups: { '1': '' } }
                            : {}),
                        });
                      }}
                    >
                      <option value="SHOULD_MATCH">Should Match</option>
                      <option value="SHOULD_NOT_MATCH">Should Not Match</option>
                      <option value="EXACT_GROUPS">Exact Capture Group</option>
                    </SelectField>
                  </div>

                  {tc.assertion === 'EXACT_GROUPS' && (
                    <GroupExpectationsEditor
                      testCase={tc}
                      locale={locale}
                      onChange={(expectedGroups) => {
                        updateTestCase(tc.id, { expectedGroups });
                      }}
                    />
                  )}

                  {result && !result.passed && result.message && (
                    <p className="text-caption-md text-danger">[!] {result.message}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

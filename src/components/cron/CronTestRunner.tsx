import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CronTestExpectation } from '../../core/cron';
import { useCronStore, useWorkspaceStore } from '../../store';
import { SelectField } from '../shared';

export function CronTestRunner() {
  const testCases = useCronStore((s) => s.testCases);
  const testResults = useCronStore((s) => s.testResults);
  const primaryTimeZone = useCronStore((s) => s.primaryTimeZone);
  const baseDateIso = useCronStore((s) => s.baseDateIso);
  const parseOk = useCronStore((s) => s.parseResult.ok);

  const addTestCase = useCronStore((s) => s.addTestCase);
  const updateTestCase = useCronStore((s) => s.updateTestCase);
  const removeTestCase = useCronStore((s) => s.removeTestCase);

  const locale = useWorkspaceStore((s) => s.locale);

  const resultById = useMemo(
    () => new Map(testResults.map((r) => [r.testId, r])),
    [testResults],
  );

  const handleAdd = () => {
    const id = `cr-${Date.now().toString(36)}`;
    addTestCase({
      id,
      label: locale === 'id' ? 'Asersi jadwal baru' : 'New schedule assertion',
      isoTimestamp: baseDateIso,
      timezone: primaryTimeZone,
      expectation: 'SHOULD_TRIGGER',
    });
  };

  return (
    <section
      aria-label="Schedule Assertion Runner"
      className="border border-hairline rounded-sm bg-canvas flex flex-col"
    >
      <div className="px-md sm:px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
        <span className="text-heading-md font-bold text-ink">
          [+] {locale === 'id' ? 'Asersi Jadwal Cron' : 'Schedule Assertions'}
        </span>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-xs h-[34px] px-md rounded-sm bg-primary text-on-primary hover:bg-ink-deep text-caption-md font-medium cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{locale === 'id' ? 'Tambah Asersi' : 'Add Assertion'}</span>
        </button>
      </div>

      <div className="p-md sm:p-lg space-y-md">
        {testCases.length === 0 ? (
          <p className="text-caption-md text-mute">
            {locale === 'id'
              ? 'Belum ada asersi timestamp. Klik "Tambah Asersi" untuk membuat pengujian.'
              : 'No timestamp assertions yet. Click "Add Assertion" to create one.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-md">
            {testCases.map((tc) => {
              const result = parseOk ? resultById.get(tc.id) : undefined;
              const badgeClass = !result
                ? 'bg-surface-card text-mute border-hairline'
                : result.passed
                  ? 'bg-success/15 text-ink border-success'
                  : 'bg-danger/15 text-danger border-danger';
              const badgeLabel = !result ? 'PENDING' : result.passed ? 'PASS' : 'FAIL';

              return (
                <div
                  key={tc.id}
                  className="p-md rounded-sm border border-hairline bg-surface-soft space-y-sm"
                >
                  <div className="flex items-center justify-between gap-sm">
                    <input
                      type="text"
                      value={tc.label}
                      aria-label="Cron test case label"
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
                      aria-label="Delete cron test case"
                      onClick={() => {
                        removeTestCase(tc.id);
                      }}
                      className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-mute hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-xs">
                    <input
                      type="text"
                      value={tc.isoTimestamp}
                      aria-label="ISO timestamp"
                      placeholder="2026-01-05T09:15:00.000Z"
                      onChange={(e) => {
                        updateTestCase(tc.id, { isoTimestamp: e.target.value });
                      }}
                      className="sm:col-span-2 h-[34px] px-sm rounded-sm border border-hairline bg-canvas text-caption-md text-ink outline-none focus:border-ink"
                    />
                    <input
                      type="text"
                      value={tc.timezone}
                      aria-label="Test timezone"
                      placeholder="UTC"
                      onChange={(e) => {
                        updateTestCase(tc.id, { timezone: e.target.value });
                      }}
                      className="h-[34px] px-sm rounded-sm border border-hairline bg-canvas text-caption-md text-ink outline-none focus:border-ink"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-sm">
                    <SelectField
                      value={tc.expectation}
                      aria-label="Schedule expectation"
                      onChange={(e) => {
                        updateTestCase(tc.id, {
                          expectation: e.target.value as CronTestExpectation,
                        });
                      }}
                    >
                      <option value="SHOULD_TRIGGER">Should Trigger</option>
                      <option value="SHOULD_SKIP">Should Skip</option>
                    </SelectField>

                    {result && !result.passed && result.nearestRunIso && (
                      <span className="text-caption-md text-mute">
                        {locale === 'id' ? 'Eksekusi terdekat:' : 'Nearest run:'}{' '}
                        <code className="text-ink">{result.nearestRunIso}</code>
                      </span>
                    )}
                  </div>

                  {result && !result.passed && result.message && (
                    <p className="text-caption-md text-danger">[!] {result.message}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

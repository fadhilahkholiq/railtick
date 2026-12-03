import { useMemo, useState } from 'react';
import { CalendarClock, Lock } from 'lucide-react';
import { CRON_DIALECT_SPECS } from '../../core/cron';
import { useCronStore, useWorkspaceStore } from '../../store';
import { SelectField } from '../shared';

const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Tokyo',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Australia/Sydney',
];

function getSupportedTimeZones(): string[] {
  try {
    const intlWithSupported = Intl as unknown as {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      const list = intlWithSupported.supportedValuesOf('timeZone');
      return list.includes('UTC') ? list : ['UTC', ...list];
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_TIMEZONES;
}

function isoToDatetimeLocalValue(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function computeMonthEndIso(baseIso: string): string {
  const ms = Date.parse(baseIso);
  const d = Number.isNaN(ms) ? new Date() : new Date(ms);
  const endDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 23, 59, 0));
  return endDay.toISOString();
}

function TimeZonePicker({
  label,
  value,
  onChange,
  locked,
  allZones,
}: {
  label: string;
  value: string;
  onChange: (tz: string) => void;
  locked?: boolean;
  allZones: string[];
}) {
  const [query, setQuery] = useState('');

  const filteredZones = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? allZones.filter((tz) => tz.toLowerCase().includes(q))
      : allZones;
    const capped = matches.slice(0, 80);
    return capped.includes(value) ? capped : [value, ...capped];
  }, [allZones, query, value]);

  return (
    <div className="space-y-xs">
      <div className="flex items-center justify-between gap-xs">
        <span className="text-caption-md font-medium text-mute">{label}</span>
        {locked && (
          <span className="inline-flex items-center gap-xs text-caption-md text-ash">
            <Lock className="w-3 h-3" /> UTC
          </span>
        )}
      </div>

      {locked ? (
        <div className="h-[36px] px-sm rounded-sm border border-hairline bg-surface-card text-caption-md text-mute flex items-center">
          UTC
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-xs">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            aria-label={`Search ${label}`}
            placeholder="Filter TZ"
            className="sm:w-[130px] h-[36px] px-sm rounded-sm border border-hairline bg-surface-soft focus:bg-canvas focus:border-ink text-caption-md outline-none"
          />
          <SelectField
            value={value}
            aria-label={label}
            surface="soft"
            wrapperClassName="flex-1"
            onChange={(e) => {
              onChange(e.target.value);
            }}
          >
            {filteredZones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </SelectField>
        </div>
      )}
    </div>
  );
}

export function NextRunsPanel() {
  const dialect = useCronStore((s) => s.dialect);
  const primaryTimeZone = useCronStore((s) => s.primaryTimeZone);
  const secondaryTimeZone = useCronStore((s) => s.secondaryTimeZone);
  const baseDateIso = useCronStore((s) => s.baseDateIso);
  const nextRuns = useCronStore((s) => s.nextRuns);
  const previousRuns = useCronStore((s) => s.previousRuns);
  const parseOk = useCronStore((s) => s.parseResult.ok);

  const setPrimaryTimeZone = useCronStore((s) => s.setPrimaryTimeZone);
  const setSecondaryTimeZone = useCronStore((s) => s.setSecondaryTimeZone);
  const setBaseDateIso = useCronStore((s) => s.setBaseDateIso);

  const locale = useWorkspaceStore((s) => s.locale);
  const [direction, setDirection] = useState<'next' | 'previous'>('next');

  const allZones = useMemo(() => getSupportedTimeZones(), []);
  const spec = CRON_DIALECT_SPECS[dialect];
  const rows = direction === 'next' ? nextRuns : previousRuns;

  return (
    <section
      aria-label="Schedule Execution Simulator"
      className="border border-hairline rounded-sm bg-canvas flex flex-col"
    >
      <div className="px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
        <div className="flex items-center gap-sm">
          <CalendarClock className="w-4 h-4 text-ink" />
          <span className="text-heading-md font-bold text-ink">
            {locale === 'id' ? 'Simulasi Jadwal & Time-Travel' : 'Execution Simulator'}
          </span>
        </div>

        <div className="inline-flex rounded-sm border border-hairline bg-canvas p-[2px]">
          <button
            type="button"
            onClick={() => {
              setDirection('next');
            }}
            className={`px-sm py-[2px] rounded-sm text-caption-md font-medium cursor-pointer ${
              direction === 'next' ? 'bg-primary text-on-primary' : 'text-mute hover:text-ink'
            }`}
          >
            {locale === 'id' ? 'Berikutnya' : 'Next Runs'}
          </button>
          <button
            type="button"
            onClick={() => {
              setDirection('previous');
            }}
            className={`px-sm py-[2px] rounded-sm text-caption-md font-medium cursor-pointer ${
              direction === 'previous' ? 'bg-primary text-on-primary' : 'text-mute hover:text-ink'
            }`}
          >
            {locale === 'id' ? 'Sebelumnya' : 'Previous Runs'}
          </button>
        </div>
      </div>

      <div className="p-lg space-y-md">
        {/* Dual Timezone Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
          <TimeZonePicker
            label={locale === 'id' ? 'Zona Waktu Utama (Server)' : 'Primary/Server TZ'}
            value={primaryTimeZone}
            onChange={setPrimaryTimeZone}
            locked={spec.requiresUtc}
            allZones={allZones}
          />
          <TimeZonePicker
            label={locale === 'id' ? 'Zona Waktu Sekunder (Lokal)' : 'Secondary/Local TZ'}
            value={secondaryTimeZone}
            onChange={setSecondaryTimeZone}
            allZones={allZones}
          />
        </div>

        {/* Time-Travel Picker */}
        <div className="p-md rounded-sm border border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-xs sm:gap-sm w-full sm:w-auto min-w-0">
            <label className="text-caption-md font-medium text-mute">
              {locale === 'id' ? 'Waktu Referensi (UTC):' : 'Time-Travel Reference (UTC):'}
            </label>
            <input
              type="datetime-local"
              value={isoToDatetimeLocalValue(baseDateIso)}
              aria-label="Time-travel reference date and time"
              onChange={(e) => {
                if (!e.target.value) return;
                const isoCandidate = `${e.target.value}:00.000Z`;
                if (!Number.isNaN(Date.parse(isoCandidate))) {
                  setBaseDateIso(isoCandidate);
                }
              }}
              className="w-full sm:w-auto min-w-0 h-[36px] px-sm rounded-sm border border-hairline bg-canvas text-caption-md text-ink outline-none focus:border-ink"
            />
          </div>

          <div className="flex flex-wrap items-center gap-xs">
            <button
              type="button"
              onClick={() => {
                setBaseDateIso(new Date().toISOString());
              }}
              className="px-sm py-[2px] rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-caption-md text-ink cursor-pointer"
            >
              {locale === 'id' ? 'Sekarang' : 'Now'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBaseDateIso(computeMonthEndIso(baseDateIso));
              }}
              className="px-sm py-[2px] rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-caption-md text-ink cursor-pointer"
            >
              {locale === 'id' ? 'Akhir Bulan' : 'Month End'}
            </button>
            <button
              type="button"
              onClick={() => {
                setBaseDateIso('2028-02-28T00:00:00.000Z');
              }}
              className="px-sm py-[2px] rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-caption-md text-ink cursor-pointer"
            >
              {locale === 'id' ? 'Kabisat 2028-02-28' : 'Leap Year 2028-02-28'}
            </button>
          </div>
        </div>

        {/* Execution Table */}
        {!parseOk ? (
          <p className="text-caption-md text-mute">
            {locale === 'id'
              ? 'Perbaiki sintaks cron untuk melihat simulasi jadwal.'
              : 'Fix cron syntax errors to simulate execution timestamps.'}
          </p>
        ) : rows.length === 0 ? (
          <p className="text-caption-md text-mute">
            {locale === 'id'
              ? 'Tidak ada jadwal yang cocok dalam rentang pencarian.'
              : 'No matching runs found for this schedule.'}
          </p>
        ) : (
          <div className="overflow-x-auto border border-hairline rounded-sm">
            <table className="w-full text-left border-collapse text-caption-md">
              <thead>
                <tr className="bg-surface-soft border-b border-hairline text-mute">
                  <th className="py-xs px-sm sm:px-md font-bold">#</th>
                  <th className="py-xs px-sm sm:px-md font-bold">{primaryTimeZone}</th>
                  <th className="py-xs px-sm sm:px-md font-bold">{secondaryTimeZone}</th>
                  <th className="py-xs px-sm sm:px-md font-bold text-right">
                    {locale === 'id' ? 'Relatif' : 'Relative'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {rows.map((run, idx) => (
                  <tr key={`${run.timestamp}-${idx}`} className="bg-canvas hover:bg-surface-soft">
                    <td className="py-xs px-sm sm:px-md text-ash">{idx + 1}</td>
                    <td className="py-xs px-sm sm:px-md font-medium text-ink whitespace-nowrap">
                      {run.primaryFormatted}
                    </td>
                    <td className="py-xs px-sm sm:px-md text-body whitespace-nowrap">
                      {run.secondaryFormatted}
                    </td>
                    <td className="py-xs px-sm sm:px-md text-right whitespace-nowrap">
                      <span className="px-sm py-[1px] rounded-sm bg-surface-card text-ink">
                        {run.relativeLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

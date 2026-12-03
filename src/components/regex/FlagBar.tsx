import { useState } from 'react';
import type { RegexFlag } from '../../core/regex';
import { useRegexStore, useWorkspaceStore } from '../../store';

interface FlagMetadata {
  flag: RegexFlag;
  nameEn: string;
  nameId: string;
  descEn: string;
  descId: string;
}

const FLAG_ITEMS: FlagMetadata[] = [
  {
    flag: 'g',
    nameEn: 'global',
    nameId: 'global',
    descEn: 'Find all matches rather than stopping after the first match.',
    descId: 'Cari semua kecocokan, bukan berhenti setelah kecocokan pertama.',
  },
  {
    flag: 'i',
    nameEn: 'ignoreCase',
    nameId: 'abaikan huruf',
    descEn: 'Case-insensitive matching (e.g., A matches a).',
    descId: 'Pencocokan tidak peka huruf besar/kecil (A cocok dengan a).',
  },
  {
    flag: 'm',
    nameEn: 'multiline',
    nameId: 'multibaris',
    descEn: 'Anchors ^ and $ match the start and end of each line.',
    descId: 'Jangkar ^ dan $ cocok dengan awal dan akhir setiap baris.',
  },
  {
    flag: 's',
    nameEn: 'dotAll',
    nameId: 'dotAll',
    descEn: 'Allows dot (.) to match newline characters (\\n).',
    descId: 'Memungkinkan titik (.) mencocokkan karakter baris baru (\\n).',
  },
  {
    flag: 'u',
    nameEn: 'unicode',
    nameId: 'unicode',
    descEn: 'Full Unicode mode with surrogate pairs and \\p{...} properties (mutually exclusive with v).',
    descId: 'Mode Unicode penuh dengan pasangan surogat & properti \\p{...} (eksklusif dengan v).',
  },
  {
    flag: 'v',
    nameEn: 'unicodeSets',
    nameId: 'unicodeSets',
    descEn: 'ES2024 set operations (&&, --), string literals \\q{...}, and nested classes (mutually exclusive with u).',
    descId: 'Operasi himpunan ES2024 (&&, --), string \\q{...}, & kelas bersarang (eksklusif dengan u).',
  },
];

export function FlagBar() {
  const flags = useRegexStore((s) => s.flags);
  const toggleFlag = useRegexStore((s) => s.toggleFlag);
  const locale = useWorkspaceStore((s) => s.locale);
  const [hoveredFlag, setHoveredFlag] = useState<RegexFlag | null>(null);

  const activeFlagMeta = FLAG_ITEMS.find((item) => item.flag === hoveredFlag);

  return (
    <div className="space-y-xs">
      <div className="flex flex-wrap items-center gap-xs">
        <span className="text-caption-md font-medium text-mute mr-xs">
          {locale === 'id' ? 'Flag:' : 'Flags:'}
        </span>
        {FLAG_ITEMS.map((item) => {
          const isActive = flags.includes(item.flag);
          const name = locale === 'id' ? item.nameId : item.nameEn;
          const desc = locale === 'id' ? item.descId : item.descEn;

          return (
            <button
              key={item.flag}
              type="button"
              aria-pressed={isActive}
              title={desc}
              onClick={() => {
                toggleFlag(item.flag);
              }}
              onMouseEnter={() => {
                setHoveredFlag(item.flag);
              }}
              onMouseLeave={() => {
                setHoveredFlag((prev) => (prev === item.flag ? null : prev));
              }}
              onFocus={() => {
                setHoveredFlag(item.flag);
              }}
              onBlur={() => {
                setHoveredFlag((prev) => (prev === item.flag ? null : prev));
              }}
              className={`inline-flex items-center gap-xs px-[10px] py-[2px] rounded-sm border text-caption-md cursor-pointer transition-colors ${
                isActive
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-canvas text-mute border-hairline hover:border-ink hover:text-ink'
              }`}
            >
              <span className="font-bold">{item.flag}</span>
              <span className={isActive ? 'text-on-dark-mute' : 'text-ash'}>{name}</span>
            </button>
          );
        })}
      </div>

      <p className="text-caption-md text-stone min-h-[28px]">
        {activeFlagMeta
          ? `[${activeFlagMeta.flag}] ${
              locale === 'id' ? activeFlagMeta.descId : activeFlagMeta.descEn
            }`
          : locale === 'id'
            ? 'Arahkan kursor ke flag untuk melihat detail perilaku.'
            : 'Hover a flag chip to inspect its matching behavior.'}
      </p>
    </div>
  );
}

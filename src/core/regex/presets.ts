import type { RegexTestCase } from './types';

export interface RegexPreset {
  id: string;
  nameEn: string;
  nameId: string;
  descriptionEn: string;
  descriptionId: string;
  pattern: string;
  flags: string;
  sampleText: string;
  testCases: RegexTestCase[];
  isRedosDemo?: boolean;
}

export const REGEX_PRESETS: RegexPreset[] = [
  {
    id: 'iso-date',
    nameEn: 'ISO 8601 Date',
    nameId: 'Tanggal ISO 8601',
    descriptionEn: 'Matches YYYY-MM-DD dates with named year, month, and day groups.',
    descriptionId: 'Mencocokkan tanggal YYYY-MM-DD dengan grup bernama year, month, dan day.',
    pattern: '^(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])$',
    flags: 'gm',
    sampleText: '2026-12-03\n2028-02-29\n2026-13-01\nnot-a-date',
    testCases: [
      {
        id: 'iso-1',
        label: 'Captures leap day components',
        input: '2028-02-29',
        assertion: 'EXACT_GROUPS',
        expectedGroups: { year: '2028', month: '02', day: '29' },
      },
      {
        id: 'iso-2',
        label: 'Rejects month 13',
        input: '2026-13-01',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'semver',
    nameEn: 'Semantic Versioning (SemVer)',
    nameId: 'Versi Semantik (SemVer)',
    descriptionEn: 'Validates major.minor.patch versions with optional prerelease and build metadata.',
    descriptionId: 'Memvalidasi versi major.minor.patch dengan prerelease dan metadata build opsional.',
    pattern:
      '^(?<major>0|[1-9]\\d*)\\.(?<minor>0|[1-9]\\d*)\\.(?<patch>0|[1-9]\\d*)(?:-(?<prerelease>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+(?<build>[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$',
    flags: 'gm',
    sampleText: '1.0.0\n2.4.1-alpha.1+build.42\n01.2.3\n1.2',
    testCases: [
      {
        id: 'sv-1',
        label: 'Parses prerelease + build',
        input: '2.4.1-alpha.1+build.42',
        assertion: 'EXACT_GROUPS',
        expectedGroups: { major: '2', minor: '4', patch: '1', prerelease: 'alpha.1', build: 'build.42' },
      },
      {
        id: 'sv-2',
        label: 'Rejects leading zero in major',
        input: '01.2.3',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'email',
    nameEn: 'Email Address (Pragmatic)',
    nameId: 'Alamat Email (Pragmatis)',
    descriptionEn: 'Matches practical application email addresses with domain and TLD.',
    descriptionId: 'Mencocokkan alamat email praktis lengkap dengan domain dan TLD.',
    pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
    flags: 'gm',
    sampleText: 'dev@railtick.dev\nhello.world+tag@sub.example.co.id\ninvalid@\n@missing.com',
    testCases: [
      {
        id: 'em-1',
        label: 'Matches tagged email',
        input: 'hello.world+tag@sub.example.co.id',
        assertion: 'SHOULD_MATCH',
      },
      {
        id: 'em-2',
        label: 'Rejects missing domain',
        input: 'invalid@',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'id-phone',
    nameEn: 'Indonesian Phone Number',
    nameId: 'Nomor Telepon Indonesia',
    descriptionEn: 'Matches Indonesian mobile prefixes (+62, 62, or 08) cleanly.',
    descriptionId: 'Mencocokkan nomor seluler Indonesia dengan awalan +62, 62, atau 08.',
    pattern: '^(?:\\+62|62|0)8[1-9][0-9]{6,10}$',
    flags: 'gm',
    sampleText: '+6281234567890\n08123456789\n628571234567\n0215551234',
    testCases: [
      {
        id: 'id-1',
        label: 'Accepts +62 mobile number',
        input: '+6281234567890',
        assertion: 'SHOULD_MATCH',
      },
      {
        id: 'id-2',
        label: 'Accepts local 08 prefix',
        input: '08123456789',
        assertion: 'SHOULD_MATCH',
      },
      {
        id: 'id-3',
        label: 'Rejects landline 021',
        input: '0215551234',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'url-query',
    nameEn: 'URL with Query Params',
    nameId: 'URL dengan Parameter Query',
    descriptionEn: 'Extracts protocol, host, optional port, path, and query string.',
    descriptionId: 'Mengekstrak protokol, host, port opsional, path, dan query string.',
    pattern:
      '^(?<protocol>https?)://(?<host>[a-zA-Z0-9.-]+)(?::(?<port>\\d{1,5}))?(?<path>/[^?#]*)?(?:\\?(?<query>[^#]*))?$',
    flags: 'gm',
    sampleText: 'https://railtick.dev:8443/docs/regex?mode=rail&lang=en\nhttp://localhost/health\nftp://invalid.example',
    testCases: [
      {
        id: 'url-1',
        label: 'Extracts host, port, and query',
        input: 'https://railtick.dev:8443/docs/regex?mode=rail&lang=en',
        assertion: 'EXACT_GROUPS',
        expectedGroups: {
          protocol: 'https',
          host: 'railtick.dev',
          port: '8443',
          path: '/docs/regex',
          query: 'mode=rail&lang=en',
        },
      },
      {
        id: 'url-2',
        label: 'Rejects non-HTTP scheme',
        input: 'ftp://invalid.example',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'password-strength',
    nameEn: 'Password Strength (Lookaheads)',
    nameId: 'Kekuatan Kata Sandi (Lookahead)',
    descriptionEn: 'Requires 8+ chars with lowercase, uppercase, digit, and symbol via lookaheads.',
    descriptionId: 'Memerlukan min 8 karakter dengan huruf kecil, besar, angka, dan simbol via lookahead.',
    pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$',
    flags: 'gm',
    sampleText: 'RailTick#2026\nweakpass\nNoSymbol123\nShort1!',
    testCases: [
      {
        id: 'pw-1',
        label: 'Accepts strong passphrase',
        input: 'RailTick#2026',
        assertion: 'SHOULD_MATCH',
      },
      {
        id: 'pw-2',
        label: 'Rejects missing symbol',
        input: 'NoSymbol123',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
  {
    id: 'redos-demo',
    nameEn: 'ReDoS Demo (Watchdog Test)',
    nameId: 'Demo ReDoS (Uji Watchdog)',
    descriptionEn:
      'Intentional catastrophic backtracking pattern ^(a+)+$ demonstrating Web Worker termination.',
    descriptionId:
      'Pola catastrophic backtracking ^(a+)+$ untuk mendemonstrasikan proteksi timeout Web Worker.',
    pattern: '^(a+)+$',
    flags: '',
    sampleText: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!',
    isRedosDemo: true,
    testCases: [
      {
        id: 'redos-1',
        label: 'Triggers worker timeout guard safely',
        input: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!',
        assertion: 'SHOULD_NOT_MATCH',
      },
    ],
  },
];

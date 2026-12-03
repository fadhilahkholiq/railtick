import { describe, expect, it } from 'vitest';
import {
  REGEX_PRESETS,
  detectRe2Incompatibilities,
  escapeSlashDelimiters,
  exportRegexCode,
  parseRegex,
  type RegexTestCase,
} from '../../src/core/regex';

describe('Regex exporters & presets', () => {
  it('escapes unescaped forward slashes cleanly without double-escaping', () => {
    expect(escapeSlashDelimiters('')).toBe('(?:)');
    expect(escapeSlashDelimiters('https://a/b')).toBe('https:\\/\\/a\\/b');
    expect(escapeSlashDelimiters('a\\/b\\\\/c')).toBe('a\\/b\\\\\\/c');
  });

  it('exports JavaScript, TypeScript, PHP, and Python with mapped flags and named groups', () => {
    const pattern = '^(?<year>\\d{4})/\\d{2}$';
    const flags = 'ims';

    const js = exportRegexCode({ pattern, flags, testCases: [], target: 'javascript' });
    expect(js.code).toContain('/^(?<year>\\d{4})\\/\\d{2}$/ims');

    const ts = exportRegexCode({ pattern, flags, testCases: [], target: 'typescript' });
    expect(ts.code).toContain('const regex: RegExp =');

    const php = exportRegexCode({ pattern, flags: 'giu', testCases: [], target: 'php' });
    expect(php.code).toContain('preg_match_all');
    expect(php.code).toContain('/^(?<year>\\d{4})\\/\\d{2}$/iu');

    const py = exportRegexCode({
      pattern: '(?<=@)(?<user>[a-z]+)',
      flags: 'im',
      testCases: [],
      target: 'python',
    });
    expect(py.code).toContain('(?<=@)(?P<user>[a-z]+)');
    expect(py.code).toContain('re.IGNORECASE | re.MULTILINE');
  });

  it('detects Go RE2 incompatibilities (lookarounds, backreferences, v flag)', () => {
    const parsed = parseRegex('^(?=.*[A-Z])(?<ch>\\w)\\k<ch>$');
    expect(parsed.ok).toBe(true);
    const ast = parsed.ok ? parsed.ast : null;

    const warnings = detectRe2Incompatibilities('^(?=.*[A-Z])(?<ch>\\w)\\k<ch>$', 'v', ast);
    expect(warnings.some((w) => w.includes('lookahead or lookbehind'))).toBe(true);
    expect(warnings.some((w) => w.includes('backreferences'))).toBe(true);
    expect(warnings.some((w) => w.includes('unicodeSets'))).toBe(true);

    const goOut = exportRegexCode({
      pattern: '^(?=.*[A-Z])(?<ch>\\w)\\k<ch>$',
      flags: '',
      ast,
      testCases: [],
      target: 'go',
    });
    expect(goOut.warnings.length).toBeGreaterThanOrEqual(2);
    expect(goOut.code).toContain('// WARNING:');
    expect(goOut.code).toContain('regexp.MustCompile');
  });

  it('generates Vitest assertion suite from RegexTestCase[]', () => {
    const testCases: RegexTestCase[] = [
      { id: '1', label: 'matches valid', input: '2026-12-03', assertion: 'SHOULD_MATCH' },
      { id: '2', label: 'skips bad', input: 'nope', assertion: 'SHOULD_NOT_MATCH' },
      {
        id: '3',
        label: 'captures year',
        input: '2026-12-03',
        assertion: 'EXACT_GROUPS',
        expectedGroups: { year: '2026', '1': '2026' },
      },
    ];

    const out = exportRegexCode({
      pattern: '^(?<year>\\d{4})-\\d{2}-\\d{2}$',
      flags: 'g',
      testCases,
      target: 'vitest',
    });

    expect(out.code).toContain("import { describe, expect, it } from 'vitest';");
    expect(out.code).toContain('expect(re.test("2026-12-03")).toBe(true);');
    expect(out.code).toContain('expect(re.test("nope")).toBe(false);');
    expect(out.code).toContain('expect(match?.groups?.["year"]).toBe("2026");');
    expect(out.code).toContain('expect(match?.[1]).toBe("2026");');
  });

  it('ensures every curated Regex preset parses validly', () => {
    expect(REGEX_PRESETS.length).toBeGreaterThanOrEqual(7);
    expect(REGEX_PRESETS.some((p) => p.isRedosDemo)).toBe(true);
    for (const preset of REGEX_PRESETS) {
      const parsed = parseRegex(preset.pattern, preset.flags, 'en');
      expect(parsed.ok).toBe(true);
    }
  });
});

import type { RailASTNode, RegexTestCase } from './types';

export type RegexExportTarget =
  | 'javascript'
  | 'typescript'
  | 'php'
  | 'go'
  | 'python'
  | 'vitest';

export interface RegexExportOptions {
  pattern: string;
  flags: string;
  ast?: RailASTNode | null;
  testCases: RegexTestCase[];
  target: RegexExportTarget;
}

export interface RegexExportOutput {
  target: RegexExportTarget;
  title: string;
  language: string;
  code: string;
  warnings: string[];
}

export function escapeSlashDelimiters(pattern: string): string {
  if (pattern.length === 0) {
    return '(?:)';
  }
  let out = '';
  let backslashes = 0;
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === undefined) continue;
    if (ch === '\\') {
      backslashes += 1;
      out += ch;
      continue;
    }
    if (ch === '/' && backslashes % 2 === 0) {
      out += '\\/';
    } else {
      out += ch;
    }
    backslashes = 0;
  }
  return out;
}

export function detectRe2Incompatibilities(
  pattern: string,
  flags: string,
  ast?: RailASTNode | null,
): string[] {
  const warnings: string[] = [];
  let hasLookaround = false;
  let hasBackref = false;

  if (ast) {
    const walk = (node: RailASTNode): void => {
      if (
        node.kind === 'assertion' &&
        (node.meta.assertionKind === 'lookahead' ||
          node.meta.assertionKind === 'lookbehind')
      ) {
        hasLookaround = true;
      }
      if (node.kind === 'backreference') {
        hasBackref = true;
      }
      for (const child of node.children) {
        walk(child);
      }
    };
    walk(ast);
  } else {
    if (/\(\?(?:=|!|<=|<!)/.test(pattern)) {
      hasLookaround = true;
    }
    if (/\\(?:[1-9]\d*|k<[^>]+>)/.test(pattern)) {
      hasBackref = true;
    }
  }

  if (hasLookaround) {
    warnings.push(
      'Go RE2 does not support lookahead or lookbehind assertions ((?=...), (?!...), (?<=...), (?<!...)).',
    );
  }
  if (hasBackref) {
    warnings.push('Go RE2 does not support backreferences (\\1, \\k<name>).');
  }
  if (flags.includes('v')) {
    warnings.push('Go RE2 does not support JavaScript ES2024 unicodeSets (v) flag syntax.');
  }
  return warnings;
}

function convertNamedGroupsForPython(pattern: string): string {
  // Convert JS (?<name>...) to Python (?P<name>...) while leaving lookbehinds (?<= / (?<! untouched
  let out = '';
  let backslashes = 0;
  let inCharClass = false;

  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === undefined) continue;
    if (ch === '\\') {
      backslashes += 1;
      out += ch;
      continue;
    }

    const escaped = backslashes % 2 === 1;
    backslashes = 0;

    if (!escaped) {
      if (ch === '[') {
        inCharClass = true;
      } else if (ch === ']' && inCharClass) {
        inCharClass = false;
      } else if (
        !inCharClass &&
        ch === '(' &&
        pattern.slice(i, i + 3) === '(?<' &&
        pattern[i + 3] !== '=' &&
        pattern[i + 3] !== '!'
      ) {
        out += '(?P<';
        i += 2;
        continue;
      }
    }

    out += ch;
  }

  return out;
}

function toGoStringLiteral(pattern: string): string {
  if (!pattern.includes('`') && !pattern.includes('\n') && !pattern.includes('\r')) {
    return `\`${pattern}\``;
  }
  return JSON.stringify(pattern);
}

function buildGoPatternWithFlags(pattern: string, flags: string): string {
  const inline = `${flags.includes('i') ? 'i' : ''}${flags.includes('m') ? 'm' : ''}${flags.includes('s') ? 's' : ''}`;
  const withNamed = pattern.replace(/\(\?<([A-Za-z_]\w*)>/g, '(?P<$1>');
  return inline.length > 0 ? `(?${inline})${withNamed}` : withNamed;
}

function buildVitestSuite(
  pattern: string,
  flags: string,
  testCases: RegexTestCase[],
): string {
  const regexLiteral = `/${escapeSlashDelimiters(pattern)}/${flags}`;
  const casesToEmit: RegexTestCase[] =
    testCases.length > 0
      ? testCases
      : [
          {
            id: 'example',
            label: 'matches expected input',
            input: 'example',
            assertion: 'SHOULD_MATCH',
          },
        ];

  const blocks = casesToEmit.map((tc) => {
    const title = JSON.stringify(tc.label || tc.id);
    const input = JSON.stringify(tc.input);
    if (tc.assertion === 'SHOULD_MATCH') {
      return [
        `  it(${title}, () => {`,
        `    const re = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ''));`,
        `    expect(re.test(${input})).toBe(true);`,
        `  });`,
      ].join('\n');
    }
    if (tc.assertion === 'SHOULD_NOT_MATCH') {
      return [
        `  it(${title}, () => {`,
        `    const re = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ''));`,
        `    expect(re.test(${input})).toBe(false);`,
        `  });`,
      ].join('\n');
    }

    const expectedEntries = Object.entries(tc.expectedGroups ?? {});
    const namedAssertions: string[] = [];
    const indexedAssertions: string[] = [];

    for (const [key, val] of expectedEntries) {
      if (/^\d+$/.test(key)) {
        const idx = Number(key);
        indexedAssertions.push(
          `    expect(match?.[${idx}]).toBe(${val === undefined ? 'undefined' : JSON.stringify(val)});`,
        );
      } else {
        namedAssertions.push(
          `    expect(match?.groups?.[${JSON.stringify(key)}]).toBe(${val === undefined ? 'undefined' : JSON.stringify(val)});`,
        );
      }
    }

    return [
      `  it(${title}, () => {`,
      `    const re = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, ''));`,
      `    const match = re.exec(${input});`,
      `    expect(match).not.toBeNull();`,
      ...indexedAssertions,
      ...namedAssertions,
      `  });`,
    ].join('\n');
  });

  return [
    `import { describe, expect, it } from 'vitest';`,
    ``,
    `const pattern = ${regexLiteral};`,
    ``,
    `describe('Regex assertions', () => {`,
    blocks.join('\n\n'),
    `});`,
  ].join('\n');
}

export function exportRegexCode(options: RegexExportOptions): RegexExportOutput {
  const { pattern, flags, ast, testCases, target } = options;
  const escapedLiteral = `/${escapeSlashDelimiters(pattern)}/${flags}`;

  switch (target) {
    case 'javascript':
      return {
        target,
        title: 'JavaScript',
        language: 'javascript',
        warnings: [],
        code: [
          `const regex = ${escapedLiteral};`,
          `const input = "sample text";`,
          `const matches = Array.from(input.matchAll(new RegExp(regex.source, regex.flags.includes("g") ? regex.flags : regex.flags + "g")));`,
          `console.log(matches.map((m) => m[0]));`,
        ].join('\n'),
      };

    case 'typescript':
      return {
        target,
        title: 'TypeScript',
        language: 'typescript',
        warnings: [],
        code: [
          `const regex: RegExp = ${escapedLiteral};`,
          `export function matchAll(input: string): RegExpExecArray[] {`,
          `  const flags = regex.flags.includes('g') ? regex.flags : \`\${regex.flags}g\`;`,
          `  return Array.from(input.matchAll(new RegExp(regex.source, flags)));`,
          `}`,
        ].join('\n'),
      };

    case 'php': {
      const warnings: string[] = [];
      if (flags.includes('v')) {
        warnings.push('PHP PCRE does not support JavaScript ES2024 unicodeSets (v) flag.');
      }
      const phpFlags = `${flags.includes('i') ? 'i' : ''}${flags.includes('m') ? 'm' : ''}${flags.includes('s') ? 's' : ''}${flags.includes('u') ? 'u' : ''}`;
      const phpPattern = escapeSlashDelimiters(pattern);
      const phpQuoted = `'/${phpPattern}/${phpFlags}'`.replace(/\\/g, (m, offset, str) => {
        // Keep backslashes intact; only escape single quotes inside PHP single-quoted literal
        void offset;
        void str;
        return m;
      });
      const safePhpString = `'/${phpPattern.replace(/'/g, "\\'")}/${phpFlags}'`;
      void phpQuoted;
      const fnName = flags.includes('g') ? 'preg_match_all' : 'preg_match';
      return {
        target,
        title: 'PHP (PCRE)',
        language: 'php',
        warnings,
        code: [
          `<?php`,
          `$pattern = ${safePhpString};`,
          `$input = 'sample text';`,
          `$matches = [];`,
          `if (${fnName}($pattern, $input, $matches)) {`,
          `    var_dump($matches);`,
          `}`,
        ].join('\n'),
      };
    }

    case 'go': {
      const warnings = detectRe2Incompatibilities(pattern, flags, ast);
      const goPattern = buildGoPatternWithFlags(pattern, flags);
      const warningBlock =
        warnings.length > 0
          ? warnings.map((w) => `// WARNING: ${w}`).join('\n') + '\n'
          : '';

      return {
        target,
        title: 'Go (RE2)',
        language: 'go',
        warnings,
        code: [
          `package main`,
          ``,
          `import (`,
          `	"fmt"`,
          `	"regexp"`,
          `)`,
          ``,
          `${warningBlock}var re = regexp.MustCompile(${toGoStringLiteral(goPattern)})`,
          ``,
          `func main() {`,
          `	fmt.Println(re.FindAllString("sample text", -1))`,
          `}`,
        ].join('\n'),
      };
    }

    case 'python': {
      const warnings: string[] = [];
      if (flags.includes('v')) {
        warnings.push('Python re does not support JavaScript unicodeSets (v) flag.');
      }
      const pyPattern = convertNamedGroupsForPython(pattern);
      const pyFlags: string[] = [];
      if (flags.includes('i')) pyFlags.push('re.IGNORECASE');
      if (flags.includes('m')) pyFlags.push('re.MULTILINE');
      if (flags.includes('s')) pyFlags.push('re.DOTALL');
      const flagArg = pyFlags.length > 0 ? `, ${pyFlags.join(' | ')}` : '';
      const rawSafe = pyPattern.includes('"""')
        ? JSON.stringify(pyPattern)
        : pyPattern.includes('"')
          ? `r'''${pyPattern.replace(/'''/g, "\\'\\'\\'")}'''`
          : `r"${pyPattern}"`;

      return {
        target,
        title: 'Python (re)',
        language: 'python',
        warnings,
        code: [
          `import re`,
          ``,
          `pattern = re.compile(${rawSafe}${flagArg})`,
          `matches = [m.group(0) for m in pattern.finditer("sample text")]`,
          `print(matches)`,
        ].join('\n'),
      };
    }

    case 'vitest':
      return {
        target,
        title: 'Vitest/Jest Suite',
        language: 'typescript',
        warnings: [],
        code: buildVitestSuite(pattern, flags, testCases),
      };
  }
}

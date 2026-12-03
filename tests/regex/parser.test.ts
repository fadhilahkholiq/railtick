import { describe, expect, it } from 'vitest';
import {
  findInnermostNodeAtOffset,
  findNodeById,
  parseRegex,
  type RailASTNode,
} from '../../src/core/regex';

function collectIds(node: RailASTNode): string[] {
  return [node.id, ...node.children.flatMap(collectIds)];
}

describe('parseRegex', () => {
  it('parses complex groups, lookbehinds, backreferences, and lazy quantifiers with exact UTF-16 ranges', () => {
    const pattern = '^(?<year>\\d{4})-(?:foo|bar)+?(?<=bar)\\k<year>(?!baz)$';
    const result = parseRegex(pattern, 'gm', 'en');

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.ast.kind).toBe('pattern');
    expect(result.ast.range).toEqual([0, pattern.length]);

    const ids = collectIds(result.ast);
    // All IDs must be unique and deterministic
    expect(new Set(ids).size).toBe(ids.length);

    // Verify re-parsing yields identical IDs
    const reparsed = parseRegex(pattern, 'gm', 'en');
    expect(reparsed.ok).toBe(true);
    if (reparsed.ok) {
      expect(collectIds(reparsed.ast)).toEqual(ids);
    }

    // Check named capturing group
    const yearGroup = findNodeById(result.ast, 'pat.alt-0.cap-1');
    expect(yearGroup).not.toBeNull();
    expect(yearGroup?.kind).toBe('capturingGroup');
    expect(yearGroup?.meta.groupName).toBe('year');
    expect(yearGroup?.meta.groupIndex).toBe(1);
    expect(pattern.slice(yearGroup?.range[0], yearGroup?.range[1])).toBe('(?<year>\\d{4})');

    // Check lazy +? quantifier wrapping non-capturing alternation
    const lazyQuantifier = findNodeById(result.ast, 'pat.alt-0.qnt-3');
    expect(lazyQuantifier?.kind).toBe('quantifier');
    expect(lazyQuantifier?.meta.min).toBe(1);
    expect(lazyQuantifier?.meta.max).toBe(Infinity);
    expect(lazyQuantifier?.meta.greedy).toBe(false);
    expect(lazyQuantifier?.title).toContain('lazy');

    // Check positive lookbehind
    const lookbehind = findNodeById(result.ast, 'pat.alt-0.asr-4');
    expect(lookbehind?.kind).toBe('assertion');
    expect(lookbehind?.meta.assertionKind).toBe('lookbehind');
    expect(lookbehind?.meta.negated).toBe(false);

    // Check named backreference
    const backref = findNodeById(result.ast, 'pat.alt-0.ref-5');
    expect(backref?.kind).toBe('backreference');
    expect(backref?.meta.backrefTarget).toBe('year');

    // Check negative lookahead
    const lookahead = findNodeById(result.ast, 'pat.alt-0.asr-6');
    expect(lookahead?.kind).toBe('assertion');
    expect(lookahead?.meta.assertionKind).toBe('lookahead');
    expect(lookahead?.meta.negated).toBe(true);

    // Multiline flag affects ^ description
    const startAnchor = findNodeById(result.ast, 'pat.alt-0.asr-0');
    expect(startAnchor?.description).toContain('line');

    // Offset lookup returns innermost node
    const inner = findInnermostNodeAtOffset(result.ast, 10); // inside \d{4}
    expect(inner).not.toBeNull();
    expect(inner?.id).toContain('pat.alt-0.cap-1');
  });

  it('supports u (unicode) and v (unicodeSets) flags', () => {
    const uRes = parseRegex('\\p{Script=Hiragana}+\\u{1F680}', 'u', 'en');
    expect(uRes.ok).toBe(true);
    if (uRes.ok) {
      const propNode = findNodeById(uRes.ast, 'pat.alt-0.qnt-0.atom');
      expect(propNode?.kind).toBe('characterSet');
      expect(propNode?.meta.characterSetKind).toBe('property');
      expect(propNode?.meta.propertyKey).toBe('Script');
      expect(propNode?.meta.propertyValue).toBe('Hiragana');
    }

    const vRes = parseRegex('[[a-z]&&[^aeiou]][\\q{ab|cd}]', 'v', 'en');
    expect(vRes.ok).toBe(true);
    if (vRes.ok) {
      const cls = findNodeById(vRes.ast, 'pat.alt-0.cls-0');
      expect(cls?.kind).toBe('characterClass');
      expect(cls?.meta.unicodeSets).toBe(true);
      const strCls = findNodeById(vRes.ast, 'pat.alt-0.cls-1');
      expect(strCls?.kind).toBe('characterClass');
      expect(strCls?.meta.sampleChar).toBe('ab');
    }

    const vInvalid = parseRegex('[a-z&&[^aeiou]]', 'v', 'en');
    expect(vInvalid.ok).toBe(false);
  });

  it('rejects conflicting u+v flags and unknown flags cleanly', () => {
    const conflict = parseRegex('abc', 'uv');
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.error.message).toContain('u');
    }

    const unknown = parseRegex('abc', 'z');
    expect(unknown.ok).toBe(false);
  });

  it('returns structured syntax error with exact offsets without throwing', () => {
    const badGroup = parseRegex('abc(def');
    expect(badGroup.ok).toBe(false);
    if (!badGroup.ok) {
      expect(badGroup.error.message.length).toBeGreaterThan(0);
      expect(badGroup.error.start).toBeGreaterThanOrEqual(0);
      expect(badGroup.error.end).toBeLessThanOrEqual('abc(def'.length);
    }

    const badQuantifier = parseRegex('a{5,2}');
    expect(badQuantifier.ok).toBe(false);
  });

  it('handles empty patterns, empty alternatives, and Indonesian localization', () => {
    const emptyRes = parseRegex('', '', 'id');
    expect(emptyRes.ok).toBe(true);
    if (emptyRes.ok) {
      expect(emptyRes.ast.description).toContain('kosong');
    }

    const dotAllId = parseRegex('a.', 's', 'id');
    expect(dotAllId.ok).toBe(true);
    if (dotAllId.ok) {
      const dot = findNodeById(dotAllId.ast, 'pat.alt-0.set-1');
      expect(dot?.description).toContain('baris baru');
    }
  });
});

import { describe, expect, it } from 'vitest';
import { computeRailroadLayout, parseRegex } from '../../src/core/regex';

describe('computeRailroadLayout', () => {
  it('computes valid canvas dimensions and node bounds for empty and simple sequences', () => {
    const emptyParsed = parseRegex('');
    expect(emptyParsed.ok).toBe(true);
    if (emptyParsed.ok) {
      const layout = computeRailroadLayout(emptyParsed.ast);
      expect(layout.width).toBeGreaterThan(0);
      expect(layout.height).toBeGreaterThan(0);
      expect(layout.boxes.some((b) => b.variant === 'empty')).toBe(true);
    }

    const seqParsed = parseRegex('^abc$');
    expect(seqParsed.ok).toBe(true);
    if (seqParsed.ok) {
      const layout = computeRailroadLayout(seqParsed.ast);
      expect(layout.boxes.length).toBe(5);
      // Horizontal chain must be strictly increasing in X and share baseline entryY
      for (let i = 1; i < layout.boxes.length; i += 1) {
        const prev = layout.boxes[i - 1];
        const curr = layout.boxes[i];
        expect(prev).toBeDefined();
        expect(curr).toBeDefined();
        if (prev && curr) {
          expect(curr.x).toBeGreaterThan(prev.x + prev.width - 1);
          expect(curr.entryY).toBe(layout.entryY);
        }
      }
    }
  });

  it('stacks alternation branches vertically without overlap using cubic Bezier tracks', () => {
    const parsed = parseRegex('alpha|beta|gamma');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const layout = computeRailroadLayout(parsed.ast);
    const b0 = layout.nodeBounds['pat.alt-0'];
    const b1 = layout.nodeBounds['pat.alt-1'];
    const b2 = layout.nodeBounds['pat.alt-2'];

    expect(b0).toBeDefined();
    expect(b1).toBeDefined();
    expect(b2).toBeDefined();
    if (b0 && b1 && b2) {
      expect(b0.y + b0.height).toBeLessThanOrEqual(b1.y);
      expect(b1.y + b1.height).toBeLessThanOrEqual(b2.y);
    }

    const altPaths = layout.paths.filter((p) => p.style === 'alternation');
    expect(altPaths.length).toBe(6); // 3 splits + 3 merges
    for (const p of altPaths) {
      expect(p.d).toContain('C ');
    }
  });

  it('generates bypass arcs, loop tracks, lazy dashed styles, and group containers', () => {
    const parsed = parseRegex('(?<id>[a-z]+?)?(?:\\d{2,4})');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const layout = computeRailroadLayout(parsed.ast);

    // Optional quantifier ? has bypass path
    expect(layout.paths.some((p) => p.style === 'bypass')).toBe(true);
    // Lazy +? quantifier has dashed loop path and lazy badge
    expect(layout.paths.some((p) => p.style === 'dashed')).toBe(true);
    expect(layout.badges.some((b) => b.variant === 'lazy' && b.text.includes('lazy'))).toBe(true);

    // Containers for named capturing group and non-capturing group
    expect(layout.containers.length).toBe(2);
    const namedContainer = layout.containers.find((c) => c.groupKind === 'capturing');
    expect(namedContainer?.badge).toContain('?<id>');

    // Inner atom must sit completely inside its capturing group container
    const innerBound = layout.nodeBounds['pat.alt-0.qnt-0.atom.alt-0.qnt-0'];
    expect(namedContainer).toBeDefined();
    expect(innerBound).toBeDefined();
    if (namedContainer && innerBound) {
      expect(innerBound.x).toBeGreaterThanOrEqual(namedContainer.x);
      expect(innerBound.y).toBeGreaterThanOrEqual(namedContainer.y);
      expect(innerBound.x + innerBound.width).toBeLessThanOrEqual(
        namedContainer.x + namedContainer.width,
      );
      expect(innerBound.y + innerBound.height).toBeLessThanOrEqual(
        namedContainer.y + namedContainer.height,
      );
    }
  });
});

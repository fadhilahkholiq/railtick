import { StateEffect, StateField, type Extension, type Range } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import type { CronFieldToken } from '../../core/cron';
import type { RailASTNode } from '../../core/regex';

export interface TokenRangeDecoration {
  from: number;
  to: number;
  className: string;
  title?: string;
}

export interface HighlightRange {
  from: number;
  to: number;
}

export interface ErrorRangeDecoration {
  from: number;
  to: number;
  message: string;
}

export const setTokenDecorationsEffect = StateEffect.define<TokenRangeDecoration[]>();
export const setHighlightedRangeEffect = StateEffect.define<HighlightRange | null>();
export const setErrorRangeEffect = StateEffect.define<ErrorRangeDecoration | null>();

function clampSpan(from: number, to: number, docLength: number): [number, number] | null {
  const start = Math.max(0, Math.min(from, docLength));
  const end = Math.max(start, Math.min(to, docLength));
  if (end <= start) {
    return null;
  }
  return [start, end];
}

export const tokenDecorationsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setTokenDecorationsEffect)) {
        const docLen = tr.state.doc.length;
        const marks: Array<Range<Decoration>> = [];
        for (const item of effect.value) {
          const span = clampSpan(item.from, item.to, docLen);
          if (!span) continue;
          marks.push(
            Decoration.mark({
              class: item.className,
              ...(item.title ? { attributes: { title: item.title } } : {}),
            }).range(span[0], span[1]),
          );
        }
        return Decoration.set(marks, true);
      }
    }
    return tr.docChanged ? value.map(tr.changes) : value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const highlightedRangeField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setHighlightedRangeEffect)) {
        if (!effect.value) {
          return Decoration.none;
        }
        const span = clampSpan(effect.value.from, effect.value.to, tr.state.doc.length);
        if (!span) {
          return Decoration.none;
        }
        return Decoration.set([
          Decoration.mark({ class: 'rt-cm-hover-highlight' }).range(span[0], span[1]),
        ]);
      }
    }
    return tr.docChanged ? value.map(tr.changes) : value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export const errorRangeField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setErrorRangeEffect)) {
        if (!effect.value) {
          return Decoration.none;
        }
        const docLen = tr.state.doc.length;
        if (docLen === 0) {
          return Decoration.none;
        }
        const rawFrom = Math.max(0, Math.min(effect.value.from, docLen - 1));
        const rawTo = Math.max(rawFrom + 1, Math.min(effect.value.to, docLen));
        return Decoration.set([
          Decoration.mark({
            class: 'rt-cm-error-underline',
            attributes: { title: effect.value.message },
          }).range(rawFrom, rawTo),
        ]);
      }
    }
    return tr.docChanged ? value.map(tr.changes) : value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function buildRegexTokenDecorations(ast: RailASTNode): TokenRangeDecoration[] {
  const results: TokenRangeDecoration[] = [];

  const visit = (node: RailASTNode): void => {
    const [start, end] = node.range;
    switch (node.kind) {
      case 'pattern':
      case 'alternative':
        for (const child of node.children) {
          visit(child);
        }
        break;

      case 'group':
      case 'capturingGroup': {
        const firstChild = node.children[0];
        const lastChild = node.children[node.children.length - 1];
        const openEnd = firstChild ? firstChild.range[0] : Math.min(end, start + 1);
        const closeStart = lastChild ? lastChild.range[1] : Math.max(start, end - 1);
        if (openEnd > start) {
          results.push({
            from: start,
            to: openEnd,
            className: 'rt-cm-tok-group',
            title: node.title,
          });
        }
        for (const child of node.children) {
          visit(child);
        }
        if (end > closeStart) {
          results.push({
            from: closeStart,
            to: end,
            className: 'rt-cm-tok-group',
            title: node.title,
          });
        }
        break;
      }

      case 'assertion': {
        if (
          node.meta.assertionKind === 'lookahead' ||
          node.meta.assertionKind === 'lookbehind'
        ) {
          const firstChild = node.children[0];
          const lastChild = node.children[node.children.length - 1];
          const openEnd = firstChild ? firstChild.range[0] : Math.min(end, start + 3);
          const closeStart = lastChild ? lastChild.range[1] : Math.max(start, end - 1);
          if (openEnd > start) {
            results.push({
              from: start,
              to: openEnd,
              className: 'rt-cm-tok-assertion',
              title: node.title,
            });
          }
          for (const child of node.children) {
            visit(child);
          }
          if (end > closeStart) {
            results.push({
              from: closeStart,
              to: end,
              className: 'rt-cm-tok-assertion',
              title: node.title,
            });
          }
        } else {
          results.push({
            from: start,
            to: end,
            className: 'rt-cm-tok-assertion',
            title: node.title,
          });
        }
        break;
      }

      case 'quantifier': {
        const child = node.children[0];
        if (child) {
          visit(child);
          if (end > child.range[1]) {
            results.push({
              from: child.range[1],
              to: end,
              className: 'rt-cm-tok-quantifier',
              title: node.title,
            });
          }
        } else {
          results.push({
            from: start,
            to: end,
            className: 'rt-cm-tok-quantifier',
            title: node.title,
          });
        }
        break;
      }

      case 'characterClass':
        results.push({
          from: start,
          to: end,
          className: 'rt-cm-tok-class',
          title: node.title,
        });
        break;

      case 'characterSet':
        results.push({
          from: start,
          to: end,
          className: 'rt-cm-tok-charset',
          title: node.title,
        });
        break;

      case 'backreference':
        results.push({
          from: start,
          to: end,
          className: 'rt-cm-tok-backref',
          title: node.title,
        });
        break;

      case 'character':
        results.push({
          from: start,
          to: end,
          className: 'rt-cm-tok-literal',
          title: node.title,
        });
        break;
    }
  };

  visit(ast);
  return results;
}

export function createRailTickCodeMirrorTheme(): Extension {
  return EditorView.theme({
    '&': {
      fontFamily: 'var(--font-primary)',
      fontSize: '16px',
      lineHeight: '1.5',
      backgroundColor: 'var(--color-surface-soft)',
      color: 'var(--color-ink)',
      border: '1px solid var(--color-hairline)',
      borderRadius: '4px',
      transition: 'background-color 120ms ease, border-color 120ms ease',
    },
    '&.cm-focused': {
      outline: 'none',
      backgroundColor: 'var(--color-canvas)',
      borderColor: 'var(--color-ink)',
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-primary)',
      overflow: 'auto',
    },
    '.cm-content': {
      padding: '10px 12px',
      minHeight: '42px',
      caretColor: 'var(--color-ink)',
    },
    '.cm-line': {
      padding: '0',
    },
    '.cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(0, 122, 255, 0.18)',
    },
    '.cm-cursor': {
      borderLeftColor: 'var(--color-ink)',
      borderLeftWidth: '2px',
    },
  });
}

export function buildCronTokenDecorations(tokens: CronFieldToken[]): TokenRangeDecoration[] {
  return tokens.map((tok) => ({
    from: tok.range[0],
    to: tok.range[1],
    className: `rt-cron-seg-${tok.key}`,
    title: tok.key,
  }));
}

export const railTickDecorationExtensions: Extension[] = [
  tokenDecorationsField,
  highlightedRangeField,
  errorRangeField,
];

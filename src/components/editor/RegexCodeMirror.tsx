import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { findInnermostNodeAtOffset, findNodeById, type RailASTNode } from '../../core/regex';
import { useHoverStore, useRegexStore, useWorkspaceStore } from '../../store';
import {
  buildRegexTokenDecorations,
  createRailTickCodeMirrorTheme,
  railTickDecorationExtensions,
  setErrorRangeEffect,
  setHighlightedRangeEffect,
  setTokenDecorationsEffect,
} from './cmExtensions';

function resolveNodeForOffset(ast: RailASTNode, offset: number): RailASTNode | null {
  const direct = findInnermostNodeAtOffset(ast, offset);
  if (direct) return direct;
  if (offset > 0) {
    return findInnermostNodeAtOffset(ast, offset - 1);
  }
  return null;
}

export function RegexCodeMirror() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const isExternalSyncRef = useRef(false);

  const pattern = useRegexStore((s) => s.pattern);
  const flags = useRegexStore((s) => s.flags);
  const parseResult = useRegexStore((s) => s.parseResult);
  const locale = useWorkspaceStore((s) => s.locale);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const initialPattern = useRegexStore.getState().pattern;

    const getLatestAst = (): RailASTNode | null => {
      const res = useRegexStore.getState().parseResult;
      return res.ok ? res.ast : null;
    };

    const pointerSyncExtension = EditorView.domEventHandlers({
      mousemove(event, view) {
        const ast = getLatestAst();
        if (!ast) return false;
        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos === null) {
          if (useHoverStore.getState().source === 'editor') {
            useHoverStore.getState().setHover(null, null);
          }
          return false;
        }
        const node = resolveNodeForOffset(ast, pos);
        const nextId = node ? node.id : null;
        if (useHoverStore.getState().hoveredNodeId !== nextId) {
          useHoverStore.getState().setHover(nextId, nextId ? 'editor' : null);
        }
        return false;
      },
      mouseleave() {
        if (useHoverStore.getState().source === 'editor') {
          useHoverStore.getState().setHover(null, null);
        }
        return false;
      },
    });

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && !isExternalSyncRef.current) {
        useRegexStore.getState().setPattern(update.state.doc.toString());
      }
      if (update.selectionSet && update.view.hasFocus) {
        const ast = getLatestAst();
        if (!ast) return;
        const head = update.state.selection.main.head;
        const node = resolveNodeForOffset(ast, head);
        useHoverStore.getState().setSelected(node ? node.id : null, 'editor');
      }
    });

    const state = EditorState.create({
      doc: initialPattern,
      extensions: [
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        placeholder('Enter regular expression pattern'),
        createRailTickCodeMirrorTheme(),
        ...railTickDecorationExtensions,
        pointerSyncExtension,
        updateListener,
        EditorView.lineWrapping,
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    // Non-React Zustand subscription so diagram/tree hover updates CM6 without re-rendering React
    const unsubscribeHover = useHoverStore.subscribe((hoverState) => {
      const ast = getLatestAst();
      const activeId = hoverState.hoveredNodeId ?? hoverState.selectedNodeId;
      const targetNode = ast && activeId ? findNodeById(ast, activeId) : null;
      view.dispatch({
        effects: setHighlightedRangeEffect.of(
          targetNode
            ? { from: targetNode.range[0], to: targetNode.range[1] }
            : null,
        ),
      });
    });

    return () => {
      unsubscribeHover();
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Sync external pattern updates (e.g. URL share hydration or preset load) into CodeMirror
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== pattern) {
      isExternalSyncRef.current = true;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: pattern },
      });
      isExternalSyncRef.current = false;
    }
  }, [pattern]);

  // Update syntax token marks and error underlines when parseResult changes
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    if (parseResult.ok) {
      const tokens = buildRegexTokenDecorations(parseResult.ast);
      view.dispatch({
        effects: [
          setTokenDecorationsEffect.of(tokens),
          setErrorRangeEffect.of(null),
        ],
      });
    } else {
      view.dispatch({
        effects: [
          setTokenDecorationsEffect.of([]),
          setErrorRangeEffect.of({
            from: parseResult.error.start,
            to: parseResult.error.end,
            message: parseResult.error.message,
          }),
        ],
      });
    }
  }, [parseResult]);

  return (
    <div className="space-y-xs">
      <div className="flex items-center justify-between gap-sm">
        <span className="text-caption-md font-medium text-mute">
          {locale === 'id' ? 'Pola Regex' : 'Regex Pattern'}{' '}
          <span className="text-ash">/{flags || '—'}</span>
        </span>
        <span className="text-caption-md text-ash">
          {pattern.length} {locale === 'id' ? 'karakter' : 'chars'}
        </span>
      </div>

      <div className="flex items-stretch gap-sm">
        <span
          aria-hidden="true"
          className="hidden sm:inline-flex items-center px-sm rounded-sm border border-hairline bg-surface-card text-mute font-bold select-none"
        >
          /
        </span>
        <div
          ref={containerRef}
          aria-label="Regular expression editor"
          className="flex-1 min-w-0"
        />
        <span
          aria-hidden="true"
          className="hidden sm:inline-flex items-center px-sm rounded-sm border border-hairline bg-surface-card text-mute font-bold select-none"
        >
          /{flags}
        </span>
      </div>

      {!parseResult.ok && (
        <div
          role="alert"
          className="px-md py-xs rounded-sm border border-danger bg-surface-soft text-danger text-caption-md flex items-center justify-between gap-sm"
        >
          <span>
            <span className="font-bold">[!]</span> {parseResult.error.message}
          </span>
          <span className="text-ash shrink-0">
            @{parseResult.error.start}..{parseResult.error.end}
          </span>
        </div>
      )}
    </div>
  );
}

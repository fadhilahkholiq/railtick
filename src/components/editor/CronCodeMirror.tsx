import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import type { CronFieldToken } from '../../core/cron';
import { useCronStore, useHoverStore, useWorkspaceStore } from '../../store';
import {
  buildCronTokenDecorations,
  createRailTickCodeMirrorTheme,
  railTickDecorationExtensions,
  setErrorRangeEffect,
  setHighlightedRangeEffect,
  setTokenDecorationsEffect,
} from './cmExtensions';

function findCronTokenAtOffset(
  tokens: CronFieldToken[],
  offset: number,
): CronFieldToken | null {
  for (const tok of tokens) {
    if (offset >= tok.range[0] && offset <= tok.range[1]) {
      return tok;
    }
  }
  return null;
}

export function CronCodeMirror() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const isExternalSyncRef = useRef(false);

  const expression = useCronStore((s) => s.expression);
  const dialect = useCronStore((s) => s.dialect);
  const parseResult = useCronStore((s) => s.parseResult);
  const locale = useWorkspaceStore((s) => s.locale);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const initialExpression = useCronStore.getState().expression;

    const pointerSyncExtension = EditorView.domEventHandlers({
      mousemove(event, view) {
        const tokens = useCronStore.getState().parseResult.tokens;
        const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
        if (pos === null) {
          if (useHoverStore.getState().source === 'editor') {
            useHoverStore.getState().setActiveCronSegment(null, null);
          }
          return false;
        }
        const tok = findCronTokenAtOffset(tokens, pos);
        const nextSeg = tok ? tok.key : null;
        if (useHoverStore.getState().activeCronSegment !== nextSeg) {
          useHoverStore.getState().setActiveCronSegment(nextSeg, nextSeg ? 'editor' : null);
        }
        return false;
      },
      mouseleave() {
        if (useHoverStore.getState().source === 'editor') {
          useHoverStore.getState().setActiveCronSegment(null, null);
        }
        return false;
      },
    });

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && !isExternalSyncRef.current) {
        useCronStore.getState().setExpression(update.state.doc.toString());
      }
      if (update.selectionSet && update.view.hasFocus) {
        const tokens = useCronStore.getState().parseResult.tokens;
        const head = update.state.selection.main.head;
        const tok = findCronTokenAtOffset(tokens, head);
        useHoverStore
          .getState()
          .setActiveCronSegment(tok ? tok.key : null, tok ? 'editor' : null);
      }
    });

    const state = EditorState.create({
      doc: initialExpression,
      extensions: [
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        placeholder('*/15 9-17 * * 1-5'),
        createRailTickCodeMirrorTheme(),
        ...railTickDecorationExtensions,
        pointerSyncExtension,
        updateListener,
      ],
    });

    const view = new EditorView({
      state,
      parent: host,
    });
    viewRef.current = view;

    const unsubscribeHover = useHoverStore.subscribe((hoverState) => {
      const activeSeg = hoverState.activeCronSegment;
      const tokens = useCronStore.getState().parseResult.tokens;
      const targetToken = activeSeg ? tokens.find((t) => t.key === activeSeg) : null;
      view.dispatch({
        effects: setHighlightedRangeEffect.of(
          targetToken
            ? { from: targetToken.range[0], to: targetToken.range[1] }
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

  // Sync external expression changes (SegmentedEditor cards, quick-pickers, share links)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== expression) {
      isExternalSyncRef.current = true;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: expression },
      });
      isExternalSyncRef.current = false;
    }
  }, [expression]);

  // Apply per-segment colors and inline validation error underlines
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const tokenDecos = buildCronTokenDecorations(parseResult.tokens);
    if (parseResult.ok) {
      view.dispatch({
        effects: [
          setTokenDecorationsEffect.of(tokenDecos),
          setErrorRangeEffect.of(null),
        ],
      });
    } else {
      view.dispatch({
        effects: [
          setTokenDecorationsEffect.of(tokenDecos),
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
          {locale === 'id' ? 'Ekspresi Cron' : 'Cron Expression'}{' '}
          <span className="text-ash">[{dialect}]</span>
        </span>
        <span className="text-caption-md text-ash">
          {parseResult.tokens.length}{' '}
          {locale === 'id' ? 'kolom' : 'fields'}
        </span>
      </div>

      <div
        ref={containerRef}
        aria-label="Cron expression editor"
        className="w-full"
      />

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

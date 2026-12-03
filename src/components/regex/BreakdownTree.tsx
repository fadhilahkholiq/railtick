import { memo, useEffect, useRef, useState } from 'react';
import type { RailASTNode } from '../../core/regex';
import { useHoverStore, useRegexStore, useWorkspaceStore } from '../../store';

function nodeContainsSelected(node: RailASTNode, targetId: string): boolean {
  if (node.id === targetId) return true;
  return node.children.some((c) => nodeContainsSelected(c, targetId));
}

interface BreakdownRowProps {
  node: RailASTNode;
  depth: number;
}

const BreakdownTreeRow = memo(function BreakdownTreeRow({ node, depth }: BreakdownRowProps) {
  const isHovered = useHoverStore((s) => s.hoveredNodeId === node.id);
  const isSelected = useHoverStore((s) => s.selectedNodeId === node.id);
  const selectedNodeId = useHoverStore((s) => s.selectedNodeId);
  const hoverSource = useHoverStore((s) => s.source);

  const [expanded, setExpanded] = useState(depth < 3);
  const rowRef = useRef<HTMLDivElement | null>(null);

  const hasChildren = node.children.length > 0;
  const containsSelected =
    selectedNodeId !== null &&
    hasChildren &&
    selectedNodeId !== node.id &&
    nodeContainsSelected(node, selectedNodeId);
  const isExpanded = expanded || containsSelected;

  useEffect(() => {
    if (isSelected && hoverSource !== 'tree') {
      const el = rowRef.current;
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [isSelected, hoverSource]);

  const active = isHovered || isSelected;

  return (
    <div>
      <div
        ref={rowRef}
        data-node-id={node.id}
        onMouseEnter={() => {
          useHoverStore.getState().setHover(node.id, 'tree');
        }}
        onMouseLeave={() => {
          if (useHoverStore.getState().hoveredNodeId === node.id) {
            useHoverStore.getState().setHover(null, null);
          }
        }}
        onClick={() => {
          useHoverStore.getState().setSelected(node.id, 'tree');
        }}
        style={{ paddingLeft: `${depth * 16 + 12}px` }}
        className={`pr-md py-xs border-b border-hairline flex items-start gap-sm cursor-pointer transition-colors ${
          active ? 'bg-surface-card outline-1 outline-accent' : 'bg-canvas hover:bg-surface-soft'
        }`}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={isExpanded ? 'Collapse node' : 'Expand node'}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((prev) => !prev);
            }}
            className="text-caption-md font-bold text-mute hover:text-ink shrink-0 cursor-pointer select-none"
          >
            {isExpanded ? '[-]' : '[+]'}
          </button>
        ) : (
          <span className="text-caption-md text-ash shrink-0 select-none">[·]</span>
        )}

        <div className="min-w-0 flex-1 space-y-[2px]">
          <div className="flex flex-wrap items-center gap-sm">
            <code className="px-[6px] py-[1px] rounded-sm bg-surface-card border border-hairline text-caption-md font-bold text-ink max-w-[220px] truncate">
              {node.raw || 'ε'}
            </code>
            <span className="text-caption-md font-bold text-ink">{node.title}</span>
            {node.example !== undefined && node.example.length > 0 && (
              <span className="px-[6px] py-[1px] rounded-sm bg-surface-soft border border-hairline text-caption-md text-stone">
                e.g. <code className="text-ink">{node.example}</code>
              </span>
            )}
          </div>
          <p className="text-caption-md text-body leading-snug">{node.description}</p>
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div>
          {node.children.map((child) => (
            <BreakdownTreeRow key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
});

export function BreakdownTree() {
  const parseResult = useRegexStore((s) => s.parseResult);
  const locale = useWorkspaceStore((s) => s.locale);

  return (
    <section
      aria-label="Pattern Breakdown Tree"
      className="border border-hairline rounded-sm bg-canvas flex flex-col"
    >
      <div className="px-lg py-sm border-b border-hairline bg-surface-soft flex items-center justify-between">
        <span className="text-heading-md font-bold text-ink">
          [+] {locale === 'id' ? 'Rincian Token AST' : 'Token Breakdown'}
        </span>
        <span className="text-caption-md text-mute">
          {locale === 'id' ? 'Sinkron hover dua arah' : 'Bi-directional sync'}
        </span>
      </div>

      <div className="max-h-[420px] overflow-auto">
        {parseResult.ok ? (
          <BreakdownTreeRow node={parseResult.ast} depth={0} />
        ) : (
          <div className="p-lg text-caption-md text-danger">
            [!] {parseResult.error.message}
          </div>
        )}
      </div>
    </section>
  );
}

import { memo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import type {
  RailroadBadge,
  RailroadBox,
  RailroadGroupContainer,
  RailroadPath,
} from '../../core/regex';
import { useHoverStore, useRegexStore, useWorkspaceStore } from '../../store';

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2.4;
const ZOOM_STEP = 0.15;

const SvgGroupContainer = memo(function SvgGroupContainer({
  container,
}: {
  container: RailroadGroupContainer;
}) {
  const isHovered = useHoverStore((s) => s.hoveredNodeId === container.nodeId);
  const isSelected = useHoverStore((s) => s.selectedNodeId === container.nodeId);
  const active = isHovered || isSelected;

  const strokeColor = active
    ? '#007aff'
    : container.groupKind === 'lookaround'
      ? container.negated
        ? '#ff3b30'
        : '#cc7f08'
      : '#646262';

  const fillColor = active
    ? 'rgba(0, 122, 255, 0.05)'
    : 'rgba(248, 247, 247, 0.55)';

  return (
    <g
      data-node-id={container.nodeId}
      className="cursor-pointer"
      onMouseEnter={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setHover(container.nodeId, 'diagram');
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        if (useHoverStore.getState().hoveredNodeId === container.nodeId) {
          useHoverStore.getState().setHover(null, null);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setSelected(container.nodeId, 'diagram');
      }}
    >
      <rect
        x={container.x}
        y={container.y}
        width={container.width}
        height={container.height}
        rx={4}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={active ? 1.75 : 1}
        strokeDasharray="4 3"
      />
      <rect
        x={container.x + 6}
        y={container.y + 4}
        width={Math.max(40, container.badge.length * 7.2 + 12)}
        height={16}
        rx={4}
        fill={active ? '#007aff' : '#201d1d'}
      />
      <text
        x={container.x + 12}
        y={container.y + 15}
        fill="#fdfcfc"
        fontSize={10.5}
        fontWeight={600}
        fontFamily="var(--font-primary)"
      >
        {container.badge}
      </text>
    </g>
  );
});

const SvgBox = memo(function SvgBox({ box }: { box: RailroadBox }) {
  const isHovered = useHoverStore((s) => s.hoveredNodeId === box.nodeId);
  const isSelected = useHoverStore((s) => s.selectedNodeId === box.nodeId);
  const active = isHovered || isSelected;

  let fill = '#fdfcfc';
  let stroke = 'rgba(15, 0, 0, 0.28)';
  let labelColor = '#201d1d';

  if (box.variant === 'class' || box.variant === 'charset') {
    fill = '#f1eeee';
    stroke = '#646262';
  } else if (box.variant === 'assertion') {
    fill = '#f8f7f7';
    stroke = '#cc7f08';
    labelColor = '#995f06';
  } else if (box.variant === 'backref') {
    fill = '#f8f7f7';
    stroke = '#0056b3';
    labelColor = '#004085';
  } else if (box.variant === 'empty') {
    fill = '#f8f7f7';
    stroke = '#9a9898';
    labelColor = '#646262';
  }

  if (active) {
    fill = 'rgba(0, 122, 255, 0.1)';
    stroke = '#007aff';
  }

  const centerX = box.x + box.width / 2;
  const labelY = box.sublabel ? box.y + 16 : box.y + box.height / 2 + 4.5;

  return (
    <g
      data-node-id={box.nodeId}
      className="cursor-pointer"
      onMouseEnter={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setHover(box.nodeId, 'diagram');
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        if (useHoverStore.getState().hoveredNodeId === box.nodeId) {
          useHoverStore.getState().setHover(null, null);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setSelected(box.nodeId, 'diagram');
      }}
    >
      <rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={4}
        fill={fill}
        stroke={stroke}
        strokeWidth={active ? 2 : 1.25}
      />
      <text
        x={centerX}
        y={labelY}
        textAnchor="middle"
        fill={labelColor}
        fontSize={13}
        fontWeight={600}
        fontFamily="var(--font-primary)"
      >
        {box.label}
      </text>
      {box.sublabel && (
        <text
          x={centerX}
          y={box.y + 31}
          textAnchor="middle"
          fill="#646262"
          fontSize={9.5}
          fontFamily="var(--font-primary)"
        >
          {box.sublabel}
        </text>
      )}
    </g>
  );
});

const SvgQuantifierBadge = memo(function SvgQuantifierBadge({
  badge,
}: {
  badge: RailroadBadge;
}) {
  const isHovered = useHoverStore((s) => s.hoveredNodeId === badge.nodeId);
  const isSelected = useHoverStore((s) => s.selectedNodeId === badge.nodeId);
  const active = isHovered || isSelected;

  const isLazy = badge.variant === 'lazy';
  const pillW = Math.max(28, badge.text.length * 6.8 + 10);
  const pillH = 15;

  return (
    <g
      data-node-id={badge.nodeId}
      className="cursor-pointer"
      onMouseEnter={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setHover(badge.nodeId, 'diagram');
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        if (useHoverStore.getState().hoveredNodeId === badge.nodeId) {
          useHoverStore.getState().setHover(null, null);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        useHoverStore.getState().setSelected(badge.nodeId, 'diagram');
      }}
    >
      <rect
        x={badge.x - pillW / 2}
        y={badge.y - pillH + 3}
        width={pillW}
        height={pillH}
        rx={4}
        fill={active ? '#007aff' : isLazy ? '#fff5eb' : '#f1eeee'}
        stroke={active ? '#007aff' : isLazy ? '#cc7f08' : '#646262'}
        strokeWidth={1}
        strokeDasharray={isLazy ? '3 2' : undefined}
      />
      <text
        x={badge.x}
        y={badge.y}
        textAnchor="middle"
        fill={active ? '#fdfcfc' : isLazy ? '#995f06' : '#201d1d'}
        fontSize={10}
        fontWeight={600}
        fontFamily="var(--font-primary)"
      >
        {badge.text}
      </text>
    </g>
  );
});

const SvgTrackPath = memo(function SvgTrackPath({ path }: { path: RailroadPath }) {
  const isHovered = useHoverStore((s) => s.hoveredNodeId === path.nodeId);
  const isSelected = useHoverStore((s) => s.selectedNodeId === path.nodeId);
  const active = isHovered || isSelected;

  const stroke = active
    ? '#007aff'
    : path.style === 'bypass'
      ? '#646262'
      : path.style === 'dashed'
        ? '#cc7f08'
        : '#302c2c';

  return (
    <path
      d={path.d}
      fill="none"
      stroke={stroke}
      strokeWidth={active ? 2 : 1.5}
      strokeDasharray={path.style === 'dashed' ? '4 3' : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
});

export function RailroadDiagram() {
  const layout = useRegexStore((s) => s.layout);
  const parseOk = useRegexStore((s) => s.parseResult.ok);
  const locale = useWorkspaceStore((s) => s.locale);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  const handleZoomIn = () => {
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  };

  const handleZoomOut = () => {
    setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <section
      aria-label="Railroad Diagram"
      className="border border-hairline rounded-sm bg-canvas flex flex-col"
    >
      <div className="px-lg py-sm border-b border-hairline bg-surface-soft flex flex-wrap items-center justify-between gap-sm">
        <div className="flex items-center gap-sm">
          <span className="text-heading-md font-bold text-ink">
            [+] {locale === 'id' ? 'Diagram Rel' : 'Railroad Diagram'}
          </span>
          {!parseOk && (
            <span className="px-sm py-[1px] rounded-sm bg-surface-dark text-warning text-caption-md">
              {locale === 'id' ? 'Menampilkan diagram valid terakhir' : 'Showing last valid diagram'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-xs">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-caption-md text-mute min-w-[46px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="p-xs rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset diagram view"
            title={locale === 'id' ? 'Reset posisi & zoom' : 'Reset pan & zoom'}
            className="inline-flex items-center gap-xs px-sm py-[2px] rounded-sm border border-hairline bg-canvas hover:bg-surface-card text-caption-md text-ink cursor-pointer ml-xs focus-visible:outline-2 focus-visible:outline-accent"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{locale === 'id' ? 'Reset' : 'Reset'}</span>
          </button>
        </div>
      </div>

      <div
        className="relative overflow-auto min-h-[220px] max-h-[420px] bg-canvas select-none cursor-grab active:cursor-grabbing"
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP;
            setZoom((z) =>
              Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((z + delta).toFixed(2)))),
            );
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || e.button !== 0) return;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d) return;
          setPan({
            x: d.origX + (e.clientX - d.startX),
            y: d.origY + (e.clientY - d.startY),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        {layout ? (
          <svg
            width={Math.max(320, layout.width * zoom)}
            height={Math.max(160, layout.height * zoom)}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="img"
            aria-label="Regular expression railroad diagram"
            className="block"
          >
            <g transform={`translate(${pan.x / zoom}, ${pan.y / zoom})`}>
              {layout.containers.map((container) => (
                <SvgGroupContainer key={container.id} container={container} />
              ))}

              {layout.paths.map((path) => (
                <SvgTrackPath key={path.id} path={path} />
              ))}

              <circle
                cx={layout.startTerminal.cx}
                cy={layout.startTerminal.cy}
                r={layout.startTerminal.r}
                fill="#201d1d"
              />
              <circle
                cx={layout.endTerminal.cx}
                cy={layout.endTerminal.cy}
                r={layout.endTerminal.r}
                fill="#fdfcfc"
                stroke="#201d1d"
                strokeWidth={2}
              />

              {layout.boxes.map((box) => (
                <SvgBox key={box.id} box={box} />
              ))}

              {layout.badges.map((badge) => (
                <SvgQuantifierBadge key={badge.id} badge={badge} />
              ))}
            </g>
          </svg>
        ) : (
          <div className="p-xl text-caption-md text-mute">
            {locale === 'id' ? 'Tidak ada diagram untuk ditampilkan.' : 'No diagram available.'}
          </div>
        )}
      </div>
    </section>
  );
}

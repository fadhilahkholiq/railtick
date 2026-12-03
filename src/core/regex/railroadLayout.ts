import type { RailASTNode } from './types';

export interface RailroadLayoutConfig {
  charWidth: number;
  boxPadX: number;
  minBoxWidth: number;
  boxHeight: number;
  itemGap: number;
  branchGap: number;
  splitTrackWidth: number;
  groupPadX: number;
  groupPadTop: number;
  groupPadBottom: number;
  quantifierSidePad: number;
  quantifierBypassSpace: number;
  quantifierLoopSpace: number;
  canvasPadX: number;
  canvasPadY: number;
  terminalRadius: number;
}

export const DEFAULT_RAILROAD_CONFIG: RailroadLayoutConfig = {
  charWidth: 8.4,
  boxPadX: 12,
  minBoxWidth: 34,
  boxHeight: 32,
  itemGap: 16,
  branchGap: 14,
  splitTrackWidth: 28,
  groupPadX: 16,
  groupPadTop: 26,
  groupPadBottom: 14,
  quantifierSidePad: 20,
  quantifierBypassSpace: 22,
  quantifierLoopSpace: 26,
  canvasPadX: 28,
  canvasPadY: 20,
  terminalRadius: 5,
};

export type RailroadBoxVariant =
  | 'literal'
  | 'class'
  | 'charset'
  | 'assertion'
  | 'backref'
  | 'empty';

export interface RailroadBox {
  id: string;
  nodeId: string;
  kind: RailASTNode['kind'];
  x: number;
  y: number;
  width: number;
  height: number;
  entryY: number;
  label: string;
  sublabel?: string;
  variant: RailroadBoxVariant;
}

export interface RailroadPath {
  id: string;
  nodeId: string;
  d: string;
  style: 'solid' | 'dashed' | 'loop' | 'bypass' | 'alternation';
}

export interface RailroadGroupContainer {
  id: string;
  nodeId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  entryY: number;
  badge: string;
  groupKind: 'capturing' | 'nonCapturing' | 'lookaround' | 'modifiers';
  negated?: boolean;
}

export interface RailroadBadge {
  id: string;
  nodeId: string;
  x: number;
  y: number;
  text: string;
  variant: 'quantifier' | 'lazy';
}

export interface NodeBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  entryY: number;
}

export interface RailroadDiagramLayout {
  width: number;
  height: number;
  entryY: number;
  startTerminal: { cx: number; cy: number; r: number };
  endTerminal: { cx: number; cy: number; r: number };
  containers: RailroadGroupContainer[];
  paths: RailroadPath[];
  boxes: RailroadBox[];
  badges: RailroadBadge[];
  nodeBounds: Record<string, NodeBoundingBox>;
}

interface LayoutAccumulator {
  containers: RailroadGroupContainer[];
  paths: RailroadPath[];
  boxes: RailroadBox[];
  badges: RailroadBadge[];
  nodeBounds: Record<string, NodeBoundingBox>;
}

interface MeasuredElement {
  width: number;
  height: number;
  entryOffsetY: number;
  place: (x: number, y: number, acc: LayoutAccumulator) => void;
}

function estimateTextWidth(text: string, cfg: RailroadLayoutConfig): number {
  return Math.ceil(text.length * cfg.charWidth);
}

function formatBoxContent(node: RailASTNode): {
  label: string;
  sublabel?: string;
  variant: RailroadBoxVariant;
} {
  switch (node.kind) {
    case 'character': {
      const cp = node.meta.codePoint;
      if (cp === 0x20) return { label: '␠', sublabel: 'space', variant: 'literal' };
      if (cp === 0x09) return { label: '\\t', sublabel: 'tab', variant: 'literal' };
      if (cp === 0x0a) return { label: '\\n', sublabel: 'newline', variant: 'literal' };
      if (cp === 0x0d) return { label: '\\r', sublabel: 'CR', variant: 'literal' };
      if (cp === 0x00) return { label: '\\0', sublabel: 'null', variant: 'literal' };
      return {
        label: cp !== undefined && cp >= 0x20 && cp <= 0x10ffff ? String.fromCodePoint(cp) : node.raw,
        variant: 'literal',
      };
    }

    case 'characterSet': {
      const kind = node.meta.characterSetKind;
      if (kind === 'any') return { label: '.', sublabel: 'any', variant: 'charset' };
      if (kind === 'property') {
        return { label: node.raw, sublabel: node.meta.negated ? 'not prop' : 'unicode', variant: 'charset' };
      }
      const label = node.raw;
      const negated = Boolean(node.meta.negated);
      const map: Record<string, string> = {
        digit: negated ? 'non-digit' : 'digit',
        word: negated ? 'non-word' : 'word',
        space: negated ? 'non-space' : 'space',
      };
      return { label, sublabel: kind ? map[kind] : undefined, variant: 'charset' };
    }

    case 'characterClass': {
      const summary = node.meta.classSummary ?? node.raw;
      const truncated = summary.length > 22 ? `${summary.slice(0, 19)}…` : summary;
      return {
        label: node.meta.negated ? `[^${truncated}]` : `[${truncated}]`,
        sublabel: node.meta.negated ? 'none of' : 'one of',
        variant: 'class',
      };
    }

    case 'assertion': {
      if (node.meta.assertionKind === 'start') return { label: '^', sublabel: 'start', variant: 'assertion' };
      if (node.meta.assertionKind === 'end') return { label: '$', sublabel: 'end', variant: 'assertion' };
      return {
        label: node.raw,
        sublabel: node.meta.negated ? 'not boundary' : 'boundary',
        variant: 'assertion',
      };
    }

    case 'backreference':
      return { label: node.raw, sublabel: 'backref', variant: 'backref' };

    default:
      return { label: node.raw || 'ε', variant: 'empty' };
  }
}

function formatQuantifierLabel(min: number, max: number, greedy: boolean): string {
  let core: string;
  if (min === 0 && max === Infinity) core = '0+';
  else if (min === 1 && max === Infinity) core = '1+';
  else if (min === 0 && max === 1) core = '0..1';
  else if (min === max) core = `${min}×`;
  else if (max === Infinity) core = `${min}+`;
  else core = `${min}..${max}`;
  return !greedy && min !== max ? `${core} lazy` : core;
}

function formatGroupBadge(node: RailASTNode): {
  badge: string;
  groupKind: RailroadGroupContainer['groupKind'];
  negated?: boolean;
} {
  if (node.kind === 'capturingGroup') {
    const idx = node.meta.groupIndex ?? 1;
    return {
      badge: node.meta.groupName ? `?<${node.meta.groupName}> #${idx}` : `Group #${idx}`,
      groupKind: 'capturing',
    };
  }
  if (node.kind === 'assertion') {
    const negated = Boolean(node.meta.negated);
    if (node.meta.assertionKind === 'lookahead') {
      return {
        badge: negated ? '(?!) neg lookahead' : '(?=) lookahead',
        groupKind: 'lookaround',
        negated,
      };
    }
    return {
      badge: negated ? '(?<!) neg lookbehind' : '(?<=) lookbehind',
      groupKind: 'lookaround',
      negated,
    };
  }
  if (node.meta.modifierAdd || node.meta.modifierRemove) {
    const mod = node.meta.modifierRemove
      ? `${node.meta.modifierAdd ?? ''}-${node.meta.modifierRemove}`
      : (node.meta.modifierAdd ?? '');
    return { badge: `(?${mod}:)`, groupKind: 'modifiers' };
  }
  return { badge: '(?:)', groupKind: 'nonCapturing' };
}

function measureEmptyBox(
  nodeId: string,
  kind: RailASTNode['kind'],
): MeasuredElement {
  const width = 38;
  const height = 26;
  const entryOffsetY = height / 2;
  return {
    width,
    height,
    entryOffsetY,
    place(x, y, acc) {
      const entryY = y + entryOffsetY;
      acc.nodeBounds[nodeId] = { x, y, width, height, entryY };
      acc.boxes.push({
        id: `${nodeId}:box`,
        nodeId,
        kind,
        x,
        y,
        width,
        height,
        entryY,
        label: 'ε',
        sublabel: 'empty',
        variant: 'empty',
      });
    },
  };
}

function measureAlternative(
  alt: RailASTNode,
  cfg: RailroadLayoutConfig,
): MeasuredElement {
  if (alt.children.length === 0) {
    return measureEmptyBox(alt.id, alt.kind);
  }

  const measuredChildren = alt.children.map((child) => measureNode(child, cfg));
  let maxAbove = 0;
  let maxBelow = 0;
  let totalWidth = 0;

  for (let i = 0; i < measuredChildren.length; i += 1) {
    const m = measuredChildren[i];
    if (!m) continue;
    maxAbove = Math.max(maxAbove, m.entryOffsetY);
    maxBelow = Math.max(maxBelow, m.height - m.entryOffsetY);
    totalWidth += m.width;
    if (i > 0) {
      totalWidth += cfg.itemGap;
    }
  }

  const height = maxAbove + maxBelow;
  const entryOffsetY = maxAbove;

  return {
    width: totalWidth,
    height,
    entryOffsetY,
    place(x, y, acc) {
      const baselineY = y + entryOffsetY;
      acc.nodeBounds[alt.id] = { x, y, width: totalWidth, height, entryY: baselineY };

      let cursorX = x;
      for (let i = 0; i < measuredChildren.length; i += 1) {
        const m = measuredChildren[i];
        if (!m) continue;
        const childY = baselineY - m.entryOffsetY;
        m.place(cursorX, childY, acc);

        if (i < measuredChildren.length - 1) {
          const lineStartX = cursorX + m.width;
          const lineEndX = lineStartX + cfg.itemGap;
          acc.paths.push({
            id: `${alt.id}:rail-${i}`,
            nodeId: alt.id,
            d: `M ${lineStartX} ${baselineY} L ${lineEndX} ${baselineY}`,
            style: 'solid',
          });
        }

        cursorX += m.width + cfg.itemGap;
      }
    },
  };
}

function measureAlternation(
  ownerNodeId: string,
  alternatives: RailASTNode[],
  cfg: RailroadLayoutConfig,
): MeasuredElement {
  if (alternatives.length === 0) {
    return measureEmptyBox(ownerNodeId, 'alternative');
  }
  const firstAlt = alternatives[0];
  if (alternatives.length === 1 && firstAlt) {
    return measureAlternative(firstAlt, cfg);
  }

  const measuredBranches = alternatives.map((alt) => measureAlternative(alt, cfg));
  let maxBranchWidth = 0;
  let totalHeight = 0;

  for (let i = 0; i < measuredBranches.length; i += 1) {
    const b = measuredBranches[i];
    if (!b) continue;
    maxBranchWidth = Math.max(maxBranchWidth, b.width);
    totalHeight += b.height;
    if (i > 0) {
      totalHeight += cfg.branchGap;
    }
  }

  const splitW = cfg.splitTrackWidth;
  const width = splitW + maxBranchWidth + splitW;
  const entryOffsetY = totalHeight / 2;

  return {
    width,
    height: totalHeight,
    entryOffsetY,
    place(x, y, acc) {
      const parentEntryY = y + entryOffsetY;
      let cursorY = y;

      for (let i = 0; i < measuredBranches.length; i += 1) {
        const branch = measuredBranches[i];
        const altNode = alternatives[i];
        if (!branch || !altNode) continue;

        const branchX = x + splitW + (maxBranchWidth - branch.width) / 2;
        const branchEntryY = cursorY + branch.entryOffsetY;

        branch.place(branchX, cursorY, acc);

        // Left cubic Bezier split + horizontal padding to centered branch
        const leftSplitEndX = x + splitW;
        const leftCtrlOffset = splitW * 0.55;
        const splitPath =
          `M ${x} ${parentEntryY} ` +
          `C ${x + leftCtrlOffset} ${parentEntryY}, ${leftSplitEndX - leftCtrlOffset} ${branchEntryY}, ${leftSplitEndX} ${branchEntryY}` +
          (branchX > leftSplitEndX ? ` L ${branchX} ${branchEntryY}` : '');

        acc.paths.push({
          id: `${altNode.id}:split`,
          nodeId: altNode.id,
          d: splitPath,
          style: 'alternation',
        });

        // Right extension + cubic Bezier merge
        const branchRightX = branchX + branch.width;
        const mergeStartX = x + splitW + maxBranchWidth;
        const rightEndX = x + width;
        const mergePath =
          (branchRightX < mergeStartX
            ? `M ${branchRightX} ${branchEntryY} L ${mergeStartX} ${branchEntryY} `
            : `M ${mergeStartX} ${branchEntryY} `) +
          `C ${mergeStartX + leftCtrlOffset} ${branchEntryY}, ${rightEndX - leftCtrlOffset} ${parentEntryY}, ${rightEndX} ${parentEntryY}`;

        acc.paths.push({
          id: `${altNode.id}:merge`,
          nodeId: altNode.id,
          d: mergePath,
          style: 'alternation',
        });

        cursorY += branch.height + cfg.branchGap;
      }
    },
  };
}

function measureGroupLike(node: RailASTNode, cfg: RailroadLayoutConfig): MeasuredElement {
  const inner = measureAlternation(node.id, node.children, cfg);
  const { badge, groupKind, negated } = formatGroupBadge(node);
  const badgeMinWidth = estimateTextWidth(badge, cfg) + 20;
  const innerSpaceWidth = Math.max(inner.width, badgeMinWidth - cfg.groupPadX * 2);
  const width = innerSpaceWidth + cfg.groupPadX * 2;
  const height = inner.height + cfg.groupPadTop + cfg.groupPadBottom;
  const entryOffsetY = cfg.groupPadTop + inner.entryOffsetY;

  return {
    width,
    height,
    entryOffsetY,
    place(x, y, acc) {
      const entryY = y + entryOffsetY;
      acc.nodeBounds[node.id] = { x, y, width, height, entryY };
      acc.containers.push({
        id: `${node.id}:container`,
        nodeId: node.id,
        x,
        y,
        width,
        height,
        entryY,
        badge,
        groupKind,
        ...(negated !== undefined ? { negated } : {}),
      });

      const innerX = x + (width - inner.width) / 2;
      const innerY = y + cfg.groupPadTop;
      inner.place(innerX, innerY, acc);

      acc.paths.push({
        id: `${node.id}:entry`,
        nodeId: node.id,
        d: `M ${x} ${entryY} L ${innerX} ${entryY}`,
        style: 'solid',
      });
      acc.paths.push({
        id: `${node.id}:exit`,
        nodeId: node.id,
        d: `M ${innerX + inner.width} ${entryY} L ${x + width} ${entryY}`,
        style: 'solid',
      });
    },
  };
}

function measureQuantifier(node: RailASTNode, cfg: RailroadLayoutConfig): MeasuredElement {
  const child = node.children[0];
  const inner = child ? measureNode(child, cfg) : measureEmptyBox(`${node.id}.empty`, 'character');

  const min = node.meta.min ?? 0;
  const max = node.meta.max ?? Infinity;
  const greedy = node.meta.greedy ?? true;

  const hasBypass = min === 0;
  const hasLoop = max > 1;
  const badgeLabel = formatQuantifierLabel(min, max, greedy);

  const sidePad = hasBypass || hasLoop ? cfg.quantifierSidePad : 0;
  const topPad = hasBypass ? cfg.quantifierBypassSpace : 0;
  const bottomPad = hasLoop ? cfg.quantifierLoopSpace : 16;

  const minLabelWidth = estimateTextWidth(badgeLabel, cfg) + 24;
  const width = Math.max(inner.width + sidePad * 2, minLabelWidth);
  const height = topPad + inner.height + bottomPad;
  const entryOffsetY = topPad + inner.entryOffsetY;

  return {
    width,
    height,
    entryOffsetY,
    place(x, y, acc) {
      const entryY = y + entryOffsetY;
      acc.nodeBounds[node.id] = { x, y, width, height, entryY };

      const innerX = x + (width - inner.width) / 2;
      const innerY = y + topPad;
      inner.place(innerX, innerY, acc);

      // Straight entry/exit connecting outer rail to child
      if (innerX > x) {
        acc.paths.push({
          id: `${node.id}:in`,
          nodeId: node.id,
          d: `M ${x} ${entryY} L ${innerX} ${entryY}`,
          style: 'solid',
        });
      }
      if (innerX + inner.width < x + width) {
        acc.paths.push({
          id: `${node.id}:out`,
          nodeId: node.id,
          d: `M ${innerX + inner.width} ${entryY} L ${x + width} ${entryY}`,
          style: 'solid',
        });
      }

      if (hasBypass) {
        const arcTopY = y + 5;
        const leftStart = x + 2;
        const rightEnd = x + width - 2;
        const ctrlX = Math.min(18, sidePad * 0.9);
        const bypassD =
          `M ${leftStart} ${entryY} ` +
          `C ${leftStart + ctrlX} ${entryY}, ${leftStart} ${arcTopY}, ${leftStart + ctrlX} ${arcTopY} ` +
          `L ${rightEnd - ctrlX} ${arcTopY} ` +
          `C ${rightEnd} ${arcTopY}, ${rightEnd - ctrlX} ${entryY}, ${rightEnd} ${entryY}`;

        acc.paths.push({
          id: `${node.id}:bypass`,
          nodeId: node.id,
          d: bypassD,
          style: 'bypass',
        });
      }

      if (hasLoop) {
        const loopBottomY = y + topPad + inner.height + 12;
        const loopRightX = innerX + inner.width + 10;
        const loopLeftX = innerX - 10;
        const ctrl = 12;
        const loopD =
          `M ${loopRightX} ${entryY} ` +
          `C ${loopRightX + ctrl} ${entryY}, ${loopRightX + ctrl} ${loopBottomY}, ${loopRightX} ${loopBottomY} ` +
          `L ${loopLeftX} ${loopBottomY} ` +
          `C ${loopLeftX - ctrl} ${loopBottomY}, ${loopLeftX - ctrl} ${entryY}, ${loopLeftX} ${entryY}`;

        acc.paths.push({
          id: `${node.id}:loop`,
          nodeId: node.id,
          d: loopD,
          style: greedy ? 'loop' : 'dashed',
        });
      }

      acc.badges.push({
        id: `${node.id}:badge`,
        nodeId: node.id,
        x: x + width / 2,
        y: hasLoop ? y + height - 2 : y + topPad + inner.height + 12,
        text: badgeLabel,
        variant: !greedy && min !== max ? 'lazy' : 'quantifier',
      });
    },
  };
}

function measureLeafBox(node: RailASTNode, cfg: RailroadLayoutConfig): MeasuredElement {
  const { label, sublabel, variant } = formatBoxContent(node);
  const labelW = estimateTextWidth(label, cfg);
  const sublabelW = sublabel ? estimateTextWidth(sublabel, cfg) * 0.8 : 0;
  const width = Math.max(cfg.minBoxWidth, Math.max(labelW, sublabelW) + cfg.boxPadX * 2);
  const height = sublabel ? cfg.boxHeight + 10 : cfg.boxHeight;
  const entryOffsetY = height / 2;

  return {
    width,
    height,
    entryOffsetY,
    place(x, y, acc) {
      const entryY = y + entryOffsetY;
      acc.nodeBounds[node.id] = { x, y, width, height, entryY };
      acc.boxes.push({
        id: `${node.id}:box`,
        nodeId: node.id,
        kind: node.kind,
        x,
        y,
        width,
        height,
        entryY,
        label,
        ...(sublabel !== undefined ? { sublabel } : {}),
        variant,
      });
    },
  };
}

function measureNode(node: RailASTNode, cfg: RailroadLayoutConfig): MeasuredElement {
  switch (node.kind) {
    case 'pattern':
      return measureAlternation(node.id, node.children, cfg);
    case 'alternative':
      return measureAlternative(node, cfg);
    case 'group':
    case 'capturingGroup':
      return measureGroupLike(node, cfg);
    case 'assertion':
      if (node.meta.assertionKind === 'lookahead' || node.meta.assertionKind === 'lookbehind') {
        return measureGroupLike(node, cfg);
      }
      return measureLeafBox(node, cfg);
    case 'quantifier':
      return measureQuantifier(node, cfg);
    case 'character':
    case 'characterSet':
    case 'characterClass':
    case 'backreference':
      return measureLeafBox(node, cfg);
  }
}

export function computeRailroadLayout(
  ast: RailASTNode,
  config?: Partial<RailroadLayoutConfig>,
): RailroadDiagramLayout {
  const cfg: RailroadLayoutConfig = { ...DEFAULT_RAILROAD_CONFIG, ...config };
  const body = measureNode(ast, cfg);

  const terminalLead = 22;
  const bodyX = cfg.canvasPadX + cfg.terminalRadius * 2 + terminalLead;
  const bodyY = cfg.canvasPadY;

  const acc: LayoutAccumulator = {
    containers: [],
    paths: [],
    boxes: [],
    badges: [],
    nodeBounds: {},
  };

  body.place(bodyX, bodyY, acc);

  const entryY = bodyY + body.entryOffsetY;
  const startCx = cfg.canvasPadX + cfg.terminalRadius;
  const endCx = bodyX + body.width + terminalLead + cfg.terminalRadius;

  acc.paths.unshift({
    id: `${ast.id}:start-rail`,
    nodeId: ast.id,
    d: `M ${startCx + cfg.terminalRadius} ${entryY} L ${bodyX} ${entryY}`,
    style: 'solid',
  });

  acc.paths.push({
    id: `${ast.id}:end-rail`,
    nodeId: ast.id,
    d: `M ${bodyX + body.width} ${entryY} L ${endCx - cfg.terminalRadius} ${entryY}`,
    style: 'solid',
  });

  const width = endCx + cfg.terminalRadius + cfg.canvasPadX;
  const height = body.height + cfg.canvasPadY * 2;

  acc.nodeBounds[ast.id] = {
    x: cfg.canvasPadX,
    y: cfg.canvasPadY,
    width: width - cfg.canvasPadX * 2,
    height: body.height,
    entryY,
  };

  return {
    width,
    height,
    entryY,
    startTerminal: { cx: startCx, cy: entryY, r: cfg.terminalRadius },
    endTerminal: { cx: endCx, cy: entryY, r: cfg.terminalRadius },
    containers: acc.containers,
    paths: acc.paths,
    boxes: acc.boxes,
    badges: acc.badges,
    nodeBounds: acc.nodeBounds,
  };
}

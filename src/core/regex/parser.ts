import { RegExpParser, RegExpSyntaxError, type AST } from '@eslint-community/regexpp';
import { resolveDictionary, type Locale } from '../i18n';
import { humanizeRegexNode } from './humanizer';
import type { ParseResult, RailASTNode, RailASTNodeKind } from './types';

const ALLOWED_FLAGS = new Set(['g', 'i', 'm', 's', 'u', 'v', 'y', 'd']);

interface FlagValidationResult {
  ok: true;
  normalized: string;
  unicode: boolean;
  unicodeSets: boolean;
}

interface FlagValidationError {
  ok: false;
  message: string;
}

export function validateRegexFlags(flags: string): FlagValidationResult | FlagValidationError {
  const seen = new Set<string>();
  for (const ch of flags) {
    if (!ALLOWED_FLAGS.has(ch)) {
      return { ok: false, message: `Unsupported regular expression flag "${ch}".` };
    }
    if (seen.has(ch)) {
      return { ok: false, message: `Duplicate regular expression flag "${ch}".` };
    }
    seen.add(ch);
  }

  if (seen.has('u') && seen.has('v')) {
    return {
      ok: false,
      message: 'Flags "u" (unicode) and "v" (unicodeSets) cannot be enabled simultaneously.',
    };
  }

  return {
    ok: true,
    normalized: flags,
    unicode: seen.has('u'),
    unicodeSets: seen.has('v'),
  };
}

function summarizeCharacter(value: number): string {
  switch (value) {
    case 0x09:
      return '\\t';
    case 0x0a:
      return '\\n';
    case 0x0d:
      return '\\r';
    case 0x20:
      return 'space';
    default:
      if (value >= 0x20 && value <= 0x10ffff) {
        return String.fromCodePoint(value);
      }
      return `U+${value.toString(16).toUpperCase()}`;
  }
}

function pickCharFromClassElement(
  el: AST.CharacterClassElement | AST.ClassSetOperand | AST.ClassIntersection | AST.ClassSubtraction,
): string | undefined {
  switch (el.type) {
    case 'Character':
      return String.fromCodePoint(el.value);
    case 'CharacterClassRange':
      return String.fromCodePoint(el.min.value);
    case 'CharacterSet':
      switch (el.kind) {
        case 'digit':
          return el.negate ? 'A' : '5';
        case 'word':
          return el.negate ? '!' : 'a';
        case 'space':
          return el.negate ? 'x' : ' ';
        case 'property':
          return el.negate ? '!' : 'α';
        default:
          return 'a';
      }
    case 'ClassStringDisjunction': {
      const firstAlt = el.alternatives[0];
      if (!firstAlt) return undefined;
      return firstAlt.elements.map((c) => String.fromCodePoint(c.value)).join('');
    }
    case 'CharacterClass': {
      for (const inner of el.elements) {
        const picked = pickCharFromClassElement(inner);
        if (picked !== undefined) return picked;
      }
      return undefined;
    }
    case 'ExpressionCharacterClass':
      return pickCharFromClassElement(el.expression);
    case 'ClassIntersection':
    case 'ClassSubtraction':
      return pickCharFromClassElement(el.left);
  }
}

function summarizeClassElement(
  el: AST.CharacterClassElement | AST.ClassSetOperand | AST.ClassIntersection | AST.ClassSubtraction,
): string {
  switch (el.type) {
    case 'Character':
      return summarizeCharacter(el.value);
    case 'CharacterClassRange':
      return `${summarizeCharacter(el.min.value)}–${summarizeCharacter(el.max.value)}`;
    case 'CharacterSet':
      return el.raw;
    case 'ClassStringDisjunction':
      return el.raw;
    case 'CharacterClass':
      return el.raw;
    case 'ExpressionCharacterClass':
      return el.raw;
    case 'ClassIntersection':
      return `${summarizeClassElement(el.left)} && ${summarizeClassElement(el.right)}`;
    case 'ClassSubtraction':
      return `${summarizeClassElement(el.left)} -- ${summarizeClassElement(el.right)}`;
  }
}

function formatModifiers(modifiers: AST.Modifiers | null): { add: string; remove: string } {
  if (!modifiers) {
    return { add: '', remove: '' };
  }
  const toFlags = (f: AST.ModifierFlags): string =>
    `${f.ignoreCase ? 'i' : ''}${f.multiline ? 'm' : ''}${f.dotAll ? 's' : ''}`;
  return {
    add: toFlags(modifiers.add),
    remove: modifiers.remove ? toFlags(modifiers.remove) : '',
  };
}

interface ParseWalkContext {
  groupCounter: number;
}

function prefixForKind(kind: RailASTNodeKind): string {
  switch (kind) {
    case 'pattern':
      return 'pat';
    case 'alternative':
      return 'alt';
    case 'group':
      return 'grp';
    case 'capturingGroup':
      return 'cap';
    case 'characterClass':
      return 'cls';
    case 'characterSet':
      return 'set';
    case 'character':
      return 'chr';
    case 'quantifier':
      return 'qnt';
    case 'assertion':
      return 'asr';
    case 'backreference':
      return 'ref';
  }
}

function createSkeletonNode(
  id: string,
  kind: RailASTNodeKind,
  raw: string,
  start: number,
  end: number,
  meta: RailASTNode['meta'],
  children: RailASTNode[],
): RailASTNode {
  return {
    id,
    kind,
    raw,
    range: [start, end],
    meta,
    title: '',
    description: '',
    children,
  };
}

function convertAlternatives(
  alternatives: AST.Alternative[],
  parentId: string,
  ctx: ParseWalkContext,
): RailASTNode[] {
  return alternatives.map((alt, altIndex) => {
    const altId = `${parentId}.alt-${altIndex}`;
    const children = alt.elements.map((el, elIndex) => {
      const kind = inferElementKind(el);
      const childId = `${altId}.${prefixForKind(kind)}-${elIndex}`;
      return convertElement(el, childId, ctx);
    });
    return createSkeletonNode(altId, 'alternative', alt.raw, alt.start, alt.end, {}, children);
  });
}

function inferElementKind(el: AST.Element): RailASTNodeKind {
  switch (el.type) {
    case 'Group':
      return 'group';
    case 'CapturingGroup':
      return 'capturingGroup';
    case 'CharacterClass':
    case 'ExpressionCharacterClass':
      return 'characterClass';
    case 'CharacterSet':
      return 'characterSet';
    case 'Character':
      return 'character';
    case 'Quantifier':
      return 'quantifier';
    case 'Assertion':
      return 'assertion';
    case 'Backreference':
      return 'backreference';
  }
}

function convertAssertion(
  el: AST.Assertion,
  nodeId: string,
  ctx: ParseWalkContext,
): RailASTNode {
  switch (el.kind) {
    case 'start':
    case 'end':
      return createSkeletonNode(
        nodeId,
        'assertion',
        el.raw,
        el.start,
        el.end,
        { assertionKind: el.kind },
        [],
      );
    case 'word':
      return createSkeletonNode(
        nodeId,
        'assertion',
        el.raw,
        el.start,
        el.end,
        { assertionKind: 'word', negated: el.negate },
        [],
      );
    case 'lookahead':
    case 'lookbehind': {
      const children = convertAlternatives(el.alternatives, nodeId, ctx);
      return createSkeletonNode(
        nodeId,
        'assertion',
        el.raw,
        el.start,
        el.end,
        { assertionKind: el.kind, negated: el.negate },
        children,
      );
    }
  }
}

function convertElement(
  el: AST.Element,
  nodeId: string,
  ctx: ParseWalkContext,
): RailASTNode {
  switch (el.type) {
    case 'Group': {
      const mods = formatModifiers(el.modifiers);
      const children = convertAlternatives(el.alternatives, nodeId, ctx);
      return createSkeletonNode(
        nodeId,
        'group',
        el.raw,
        el.start,
        el.end,
        {
          ...(mods.add ? { modifierAdd: mods.add } : {}),
          ...(mods.remove ? { modifierRemove: mods.remove } : {}),
        },
        children,
      );
    }

    case 'CapturingGroup': {
      ctx.groupCounter += 1;
      const groupIndex = ctx.groupCounter;
      const children = convertAlternatives(el.alternatives, nodeId, ctx);
      return createSkeletonNode(
        nodeId,
        'capturingGroup',
        el.raw,
        el.start,
        el.end,
        {
          groupIndex,
          ...(el.name !== null ? { groupName: el.name } : {}),
        },
        children,
      );
    }

    case 'Assertion':
      return convertAssertion(el, nodeId, ctx);

    case 'CharacterClass': {
      const summaryItems = el.elements.map((item) => summarizeClassElement(item));
      const classSummary = summaryItems.slice(0, 6).join(', ') + (summaryItems.length > 6 ? ', …' : '');
      const firstSample = el.elements[0] ? pickCharFromClassElement(el.elements[0]) : undefined;
      return createSkeletonNode(
        nodeId,
        'characterClass',
        el.raw,
        el.start,
        el.end,
        {
          negated: el.negate,
          unicodeSets: el.unicodeSets,
          classSummary: classSummary || el.raw,
          sampleChar: el.negate ? '!' : (firstSample ?? 'a'),
        },
        [],
      );
    }

    case 'ExpressionCharacterClass': {
      const classSummary = summarizeClassElement(el.expression);
      const firstSample = pickCharFromClassElement(el.expression);
      return createSkeletonNode(
        nodeId,
        'characterClass',
        el.raw,
        el.start,
        el.end,
        {
          negated: el.negate,
          unicodeSets: true,
          classSummary,
          sampleChar: el.negate ? '!' : (firstSample ?? 'a'),
        },
        [],
      );
    }

    case 'CharacterSet': {
      if (el.kind === 'any') {
        return createSkeletonNode(
          nodeId,
          'characterSet',
          el.raw,
          el.start,
          el.end,
          { characterSetKind: 'any' },
          [],
        );
      }
      if (el.kind === 'property') {
        return createSkeletonNode(
          nodeId,
          'characterSet',
          el.raw,
          el.start,
          el.end,
          {
            characterSetKind: 'property',
            negated: el.negate,
            propertyKey: el.key,
            propertyValue: el.value,
          },
          [],
        );
      }
      return createSkeletonNode(
        nodeId,
        'characterSet',
        el.raw,
        el.start,
        el.end,
        {
          characterSetKind: el.kind,
          negated: el.negate,
        },
        [],
      );
    }

    case 'Character': {
      return createSkeletonNode(
        nodeId,
        'character',
        el.raw,
        el.start,
        el.end,
        { codePoint: el.value },
        [],
      );
    }

    case 'Quantifier': {
      const atomId = `${nodeId}.atom`;
      const atomNode = convertElement(el.element, atomId, ctx);
      return createSkeletonNode(
        nodeId,
        'quantifier',
        el.raw,
        el.start,
        el.end,
        {
          min: el.min,
          max: el.max,
          greedy: el.greedy,
        },
        [atomNode],
      );
    }

    case 'Backreference': {
      return createSkeletonNode(
        nodeId,
        'backreference',
        el.raw,
        el.start,
        el.end,
        { backrefTarget: el.ref },
        [],
      );
    }
  }
}

export function parseRegex(
  pattern: string,
  flags = '',
  locale: Locale = 'en',
): ParseResult {
  const dict = resolveDictionary(locale).regex;
  const flagCheck = validateRegexFlags(flags);
  if (!flagCheck.ok) {
    return {
      ok: false,
      pattern,
      flags,
      error: {
        message: flagCheck.message,
        start: 0,
        end: pattern.length,
      },
    };
  }

  try {
    const parser = new RegExpParser({ ecmaVersion: 2025 });
    const parsedPattern = parser.parsePattern(pattern, 0, pattern.length, {
      unicode: flagCheck.unicode,
      unicodeSets: flagCheck.unicodeSets,
    });

    const ctx: ParseWalkContext = { groupCounter: 0 };
    const rootId = 'pat';
    const alternatives = convertAlternatives(parsedPattern.alternatives, rootId, ctx);
    const skeleton = createSkeletonNode(
      rootId,
      'pattern',
      parsedPattern.raw,
      parsedPattern.start,
      parsedPattern.end,
      {},
      alternatives,
    );

    const ast = humanizeRegexNode(skeleton, flagCheck.normalized, locale);
    return {
      ok: true,
      pattern,
      flags: flagCheck.normalized,
      ast,
    };
  } catch (err: unknown) {
    const rawIndex =
      err instanceof RegExpSyntaxError
        ? err.index
        : typeof err === 'object' && err !== null && 'index' in err && typeof err.index === 'number'
          ? err.index
          : 0;

    const clampedStart = Math.max(0, Math.min(rawIndex, pattern.length));
    const clampedEnd =
      pattern.length === 0 ? 0 : Math.min(pattern.length, Math.max(clampedStart + 1, clampedStart));

    const message =
      err instanceof Error && err.message.trim().length > 0
        ? err.message
        : dict.errors.emptySyntaxError;

    return {
      ok: false,
      pattern,
      flags,
      error: {
        message,
        start: clampedStart,
        end: clampedEnd,
      },
    };
  }
}

export function findNodeById(ast: RailASTNode, id: string): RailASTNode | null {
  if (ast.id === id) {
    return ast;
  }
  for (const child of ast.children) {
    const found = findNodeById(child, id);
    if (found) {
      return found;
    }
  }
  return null;
}

export function findInnermostNodeAtOffset(
  ast: RailASTNode,
  offset: number,
): RailASTNode | null {
  const [start, end] = ast.range;
  if (offset < start || offset > end) {
    return null;
  }
  for (const child of ast.children) {
    const match = findInnermostNodeAtOffset(child, offset);
    if (match) {
      return match;
    }
  }
  if (ast.kind === 'pattern' || ast.kind === 'alternative') {
    return null;
  }
  return ast;
}

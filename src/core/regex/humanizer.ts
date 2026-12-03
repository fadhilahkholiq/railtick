import { resolveDictionary, type Locale, type RegexDictionary } from '../i18n';
import type { RailASTNode } from './types';

function formatCharacterDisplay(
  codePoint: number | undefined,
  raw: string,
  dict: RegexDictionary,
): { display: string; codePointHex: string; example: string } {
  const cp = codePoint ?? (raw.length > 0 ? (raw.codePointAt(0) ?? 0) : 0);
  const codePointHex = `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;

  switch (cp) {
    case 0x09:
      return {
        display: dict.character.whitespaceCharNames.tab,
        codePointHex,
        example: '\t',
      };
    case 0x0a:
      return {
        display: dict.character.whitespaceCharNames.newline,
        codePointHex,
        example: '\n',
      };
    case 0x0d:
      return {
        display: dict.character.whitespaceCharNames.carriageReturn,
        codePointHex,
        example: '\r',
      };
    case 0x0b:
      return {
        display: dict.character.whitespaceCharNames.verticalTab,
        codePointHex,
        example: '\v',
      };
    case 0x0c:
      return {
        display: dict.character.whitespaceCharNames.formFeed,
        codePointHex,
        example: '\f',
      };
    case 0x00:
      return {
        display: dict.character.whitespaceCharNames.nullByte,
        codePointHex,
        example: '\0',
      };
    case 0x20:
      return {
        display: dict.character.whitespaceCharNames.space,
        codePointHex,
        example: ' ',
      };
    default: {
      const char = cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : raw;
      return {
        display: char,
        codePointHex,
        example: char,
      };
    }
  }
}

function buildQuantifierTitle(
  min: number,
  max: number,
  greedy: boolean,
  dict: RegexDictionary,
): string {
  let base: string;
  if (min === 0 && max === Infinity) {
    base = dict.quantifier.zeroOrMoreTitle;
  } else if (min === 1 && max === Infinity) {
    base = dict.quantifier.oneOrMoreTitle;
  } else if (min === 0 && max === 1) {
    base = dict.quantifier.optionalTitle;
  } else if (min === max) {
    base = dict.quantifier.exactTitle(min);
  } else if (max === Infinity) {
    base = dict.quantifier.atLeastTitle(min);
  } else {
    base = dict.quantifier.rangeTitle(min, max);
  }

  const canVary = min !== max;
  if (!canVary) {
    return base;
  }
  const modeLabel = greedy ? dict.quantifier.greedyLabel : dict.quantifier.lazyLabel;
  return `${base} · ${modeLabel}`;
}

function formatChildExample(children: RailASTNode[]): string | undefined {
  if (children.length === 0) {
    return '';
  }
  const parts: string[] = [];
  for (const child of children) {
    if (child.example !== undefined) {
      parts.push(child.example);
    }
  }
  const combined = parts.join('');
  return combined.length > 32 ? `${combined.slice(0, 29)}...` : combined;
}

export function humanizeRegexNode(
  node: RailASTNode,
  flags: string,
  locale: Locale,
): RailASTNode {
  const dict = resolveDictionary(locale).regex;
  const isMultiline = flags.includes('m');
  const isDotAll = flags.includes('s');

  const children = node.children.map((child) => humanizeRegexNode(child, flags, locale));

  switch (node.kind) {
    case 'pattern': {
      const isEmpty = node.raw.length === 0;
      const isAlternation = children.length > 1;
      const title = isAlternation ? dict.alternative.alternationTitle : dict.pattern.title;
      const description = isEmpty
        ? dict.pattern.emptyDescription
        : isAlternation
          ? dict.alternative.alternationDescription(children.length)
          : dict.pattern.description;
      const example = isEmpty ? '' : children[0]?.example;
      return { ...node, title, description, example, children };
    }

    case 'alternative': {
      const match = /\.alt-(\d+)$/.exec(node.id);
      const branchIndex = match ? Number(match[1]) : 0;
      const title = dict.alternative.title(branchIndex);
      const description = dict.alternative.description;
      const example = formatChildExample(children);
      return { ...node, title, description, example, children };
    }

    case 'group': {
      const modAdd = node.meta.modifierAdd ?? '';
      const modRem = node.meta.modifierRemove ?? '';
      const hasModifiers = modAdd.length > 0 || modRem.length > 0;
      const flagSummary = modRem.length > 0 ? `${modAdd}-${modRem}` : modAdd;
      const title = hasModifiers
        ? dict.group.modifiersTitle(flagSummary)
        : dict.group.nonCapturingTitle;
      const description = hasModifiers
        ? dict.group.modifiersDescription(flagSummary)
        : dict.group.nonCapturingDescription;
      const example = children[0]?.example;
      return { ...node, title, description, example, children };
    }

    case 'capturingGroup': {
      const idx = node.meta.groupIndex ?? 1;
      const name = node.meta.groupName;
      const title = name
        ? dict.group.namedCapturingTitle(name, idx)
        : dict.group.capturingTitle(idx);
      const description = name
        ? dict.group.namedCapturingDescription(name, idx)
        : dict.group.capturingDescription(idx);
      const example = children[0]?.example;
      return { ...node, title, description, example, children };
    }

    case 'assertion': {
      const kind = node.meta.assertionKind;
      const negated = Boolean(node.meta.negated);
      switch (kind) {
        case 'start':
          return {
            ...node,
            title: dict.assertion.startTitle,
            description: isMultiline
              ? dict.assertion.startMultilineDescription
              : dict.assertion.startDescription,
            example: '',
            children,
          };
        case 'end':
          return {
            ...node,
            title: dict.assertion.endTitle,
            description: isMultiline
              ? dict.assertion.endMultilineDescription
              : dict.assertion.endDescription,
            example: '',
            children,
          };
        case 'word':
          return {
            ...node,
            title: negated
              ? dict.assertion.nonWordBoundaryTitle
              : dict.assertion.wordBoundaryTitle,
            description: negated
              ? dict.assertion.nonWordBoundaryDescription
              : dict.assertion.wordBoundaryDescription,
            example: '',
            children,
          };
        case 'lookahead':
          return {
            ...node,
            title: negated
              ? dict.assertion.negativeLookaheadTitle
              : dict.assertion.positiveLookaheadTitle,
            description: negated
              ? dict.assertion.negativeLookaheadDescription
              : dict.assertion.positiveLookaheadDescription,
            example: children[0]?.example,
            children,
          };
        case 'lookbehind':
          return {
            ...node,
            title: negated
              ? dict.assertion.negativeLookbehindTitle
              : dict.assertion.positiveLookbehindTitle,
            description: negated
              ? dict.assertion.negativeLookbehindDescription
              : dict.assertion.positiveLookbehindDescription,
            example: children[0]?.example,
            children,
          };
        default:
          return { ...node, children };
      }
    }

    case 'characterClass': {
      const negated = Boolean(node.meta.negated);
      const summary = node.meta.classSummary ?? node.raw;
      const title = negated ? dict.characterClass.negatedTitle : dict.characterClass.title;
      const description = negated
        ? dict.characterClass.negatedDescription(summary)
        : dict.characterClass.description(summary);
      const example = node.meta.sampleChar ?? (negated ? '!' : 'a');
      return { ...node, title, description, example, children };
    }

    case 'characterSet': {
      const setKind = node.meta.characterSetKind;
      const negated = Boolean(node.meta.negated);
      switch (setKind) {
        case 'any':
          return {
            ...node,
            title: dict.characterSet.anyTitle,
            description: isDotAll
              ? dict.characterSet.anyDotAllDescription
              : dict.characterSet.anyDescription,
            example: 'a',
            children,
          };
        case 'digit':
          return {
            ...node,
            title: negated ? dict.characterSet.nonDigitTitle : dict.characterSet.digitTitle,
            description: negated
              ? dict.characterSet.nonDigitDescription
              : dict.characterSet.digitDescription,
            example: negated ? 'A' : '5',
            children,
          };
        case 'word':
          return {
            ...node,
            title: negated ? dict.characterSet.nonWordTitle : dict.characterSet.wordTitle,
            description: negated
              ? dict.characterSet.nonWordDescription
              : dict.characterSet.wordDescription,
            example: negated ? '!' : 'w',
            children,
          };
        case 'space':
          return {
            ...node,
            title: negated ? dict.characterSet.nonSpaceTitle : dict.characterSet.spaceTitle,
            description: negated
              ? dict.characterSet.nonSpaceDescription
              : dict.characterSet.spaceDescription,
            example: negated ? 'x' : ' ',
            children,
          };
        case 'property': {
          const propKey = node.meta.propertyKey ?? '';
          const propVal = node.meta.propertyValue;
          const propName = propVal ? `${propKey}=${propVal}` : propKey;
          return {
            ...node,
            title: dict.characterSet.unicodePropertyTitle(propName, negated),
            description: dict.characterSet.unicodePropertyDescription(propName, negated),
            example: negated ? '!' : 'α',
            children,
          };
        }
        default:
          return { ...node, children };
      }
    }

    case 'character': {
      const formatted = formatCharacterDisplay(node.meta.codePoint, node.raw, dict);
      return {
        ...node,
        title: dict.character.literalTitle(formatted.display),
        description: dict.character.literalDescription(formatted.display, formatted.codePointHex),
        example: formatted.example,
        children,
      };
    }

    case 'quantifier': {
      const min = node.meta.min ?? 0;
      const max = node.meta.max ?? Infinity;
      const greedy = node.meta.greedy ?? true;
      const target = children[0];
      const targetTitle = target?.title ?? node.raw;
      const title = buildQuantifierTitle(min, max, greedy, dict);
      const description = dict.quantifier.description(targetTitle, min, max, greedy);
      const targetExample = target?.example ?? '';
      let example: string | undefined;
      if (targetExample.length > 0) {
        const repeatCount = min === 0 ? 1 : Math.min(min, 4);
        example = targetExample.repeat(repeatCount);
      }
      return { ...node, title, description, example, children };
    }

    case 'backreference': {
      const target = node.meta.backrefTarget;
      if (typeof target === 'number') {
        return {
          ...node,
          title: dict.backreference.numberedTitle(target),
          description: dict.backreference.numberedDescription(target),
          example: `\\${target}`,
          children,
        };
      }
      const name = String(target ?? '');
      return {
        ...node,
        title: dict.backreference.namedTitle(name),
        description: dict.backreference.namedDescription(name),
        example: `\\k<${name}>`,
        children,
      };
    }
  }
}

export type RegexFlag = 'g' | 'i' | 'm' | 's' | 'u' | 'v';

export type RailASTNodeKind =
  | 'pattern'
  | 'alternative'
  | 'group'
  | 'capturingGroup'
  | 'characterClass'
  | 'characterSet'
  | 'character'
  | 'quantifier'
  | 'assertion'
  | 'backreference';

export type AssertionKind = 'start' | 'end' | 'word' | 'lookahead' | 'lookbehind';

export type CharacterSetKind = 'any' | 'digit' | 'word' | 'space' | 'property';

export interface RailASTNodeMeta {
  groupIndex?: number;
  groupName?: string;
  negated?: boolean;
  min?: number;
  max?: number;
  greedy?: boolean;
  assertionKind?: AssertionKind;
  characterSetKind?: CharacterSetKind;
  propertyKey?: string;
  propertyValue?: string | null;
  codePoint?: number;
  backrefTarget?: number | string;
  modifierAdd?: string;
  modifierRemove?: string;
  unicodeSets?: boolean;
  classSummary?: string;
  sampleChar?: string;
}

export interface RailASTNode {
  id: string;
  kind: RailASTNodeKind;
  raw: string;
  range: [number, number];
  meta: RailASTNodeMeta;
  title: string;
  description: string;
  example?: string;
  children: RailASTNode[];
}

export interface RegexParseError {
  message: string;
  start: number;
  end: number;
}

export type ParseResult =
  | {
      ok: true;
      pattern: string;
      flags: string;
      ast: RailASTNode;
    }
  | {
      ok: false;
      pattern: string;
      flags: string;
      error: RegexParseError;
    };

export type RegexTestAssertion = 'SHOULD_MATCH' | 'SHOULD_NOT_MATCH' | 'EXACT_GROUPS';

export interface RegexTestCase {
  id: string;
  label: string;
  input: string;
  assertion: RegexTestAssertion;
  expectedGroups?: Record<string, string | undefined>;
}

export interface MatchSpan {
  start: number;
  end: number;
  text: string;
  groups: Record<string, string | undefined>;
  indexedGroups: Array<string | undefined>;
}

export interface RegexTestResult {
  testId: string;
  passed: boolean;
  status: 'PASS' | 'FAIL' | 'TIMEOUT' | 'ERROR';
  actualMatched: boolean;
  matches: MatchSpan[];
  message?: string;
}

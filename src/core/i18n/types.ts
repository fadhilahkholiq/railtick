export type Locale = 'en' | 'id';

export interface RegexDictionary {
  pattern: {
    title: string;
    description: string;
    emptyDescription: string;
  };
  alternative: {
    title: (index: number) => string;
    description: string;
    alternationTitle: string;
    alternationDescription: (count: number) => string;
  };
  group: {
    nonCapturingTitle: string;
    nonCapturingDescription: string;
    capturingTitle: (index: number) => string;
    capturingDescription: (index: number) => string;
    namedCapturingTitle: (name: string, index: number) => string;
    namedCapturingDescription: (name: string, index: number) => string;
    modifiersTitle: (flags: string) => string;
    modifiersDescription: (flags: string) => string;
  };
  assertion: {
    startTitle: string;
    startDescription: string;
    startMultilineDescription: string;
    endTitle: string;
    endDescription: string;
    endMultilineDescription: string;
    wordBoundaryTitle: string;
    wordBoundaryDescription: string;
    nonWordBoundaryTitle: string;
    nonWordBoundaryDescription: string;
    positiveLookaheadTitle: string;
    positiveLookaheadDescription: string;
    negativeLookaheadTitle: string;
    negativeLookaheadDescription: string;
    positiveLookbehindTitle: string;
    positiveLookbehindDescription: string;
    negativeLookbehindTitle: string;
    negativeLookbehindDescription: string;
  };
  characterClass: {
    title: string;
    negatedTitle: string;
    description: (itemsSummary: string) => string;
    negatedDescription: (itemsSummary: string) => string;
    rangeLabel: (from: string, to: string) => string;
    intersectionLabel: string;
    subtractionLabel: string;
    stringDisjunctionLabel: string;
  };
  characterSet: {
    anyTitle: string;
    anyDescription: string;
    anyDotAllDescription: string;
    digitTitle: string;
    digitDescription: string;
    nonDigitTitle: string;
    nonDigitDescription: string;
    wordTitle: string;
    wordDescription: string;
    nonWordTitle: string;
    nonWordDescription: string;
    spaceTitle: string;
    spaceDescription: string;
    nonSpaceTitle: string;
    nonSpaceDescription: string;
    unicodePropertyTitle: (property: string, negate: boolean) => string;
    unicodePropertyDescription: (property: string, negate: boolean) => string;
  };
  character: {
    literalTitle: (display: string) => string;
    literalDescription: (display: string, codePoint: string) => string;
    whitespaceCharNames: {
      tab: string;
      newline: string;
      carriageReturn: string;
      verticalTab: string;
      formFeed: string;
      nullByte: string;
      space: string;
    };
  };
  quantifier: {
    zeroOrMoreTitle: string;
    oneOrMoreTitle: string;
    optionalTitle: string;
    exactTitle: (min: number) => string;
    atLeastTitle: (min: number) => string;
    rangeTitle: (min: number, max: number) => string;
    greedyLabel: string;
    lazyLabel: string;
    description: (targetTitle: string, min: number, max: number, greedy: boolean) => string;
  };
  backreference: {
    numberedTitle: (ref: number) => string;
    numberedDescription: (ref: number) => string;
    namedTitle: (name: string) => string;
    namedDescription: (name: string) => string;
  };
  errors: {
    emptySyntaxError: string;
    invalidPatternPrefix: string;
  };
}

export interface CronDictionary {
  segments: {
    second: { label: string; description: string };
    minute: { label: string; description: string };
    hour: { label: string; description: string };
    dayOfMonth: { label: string; description: string };
    month: { label: string; description: string };
    dayOfWeek: { label: string; description: string };
    year: { label: string; description: string };
  };
  dialects: {
    unix: { name: string; summary: string };
    cloudflare: { name: string; summary: string };
    github: { name: string; summary: string };
    quartz: { name: string; summary: string };
  };
  segmentTokens: {
    every: (unit: string) => string;
    unspecified: string;
    lastDayOfMonth: string;
    lastWeekdayOfMonth: string;
    lastSpecificWeekday: (day: string) => string;
    nearestWeekday: (day: number) => string;
    nthWeekday: (day: string, nth: number) => string;
    stepFromStart: (step: number, unit: string) => string;
    stepInRange: (step: number, start: string, end: string) => string;
    range: (start: string, end: string) => string;
    list: (items: string[]) => string;
    exact: (value: string) => string;
  };
  warnings: {
    domDowOrTrap: {
      title: string;
      message: string;
    };
    impossibleDate: {
      title: string;
      message: (month: number, day: number) => string;
    };
    leapDayOnly: {
      title: string;
      message: string;
    };
    highFrequencyMinute: {
      title: string;
      message: string;
    };
    highFrequencySecond: {
      title: string;
      message: string;
    };
    githubIntervalNote: {
      title: string;
      message: string;
    };
    quartzQuestionMarkNote: {
      title: string;
      message: string;
    };
  };
  errors: {
    emptyExpression: string;
    invalidFieldCount: (expected: string, actual: number) => string;
    unsupportedToken: (token: string, dialect: string, field: string) => string;
    invalidFieldValue: (value: string, field: string, range: string) => string;
    quartzMissingQuestionMark: string;
    quartzBothQuestionMark: string;
    unsupportedMacro: (macro: string) => string;
  };
  relativeTime: {
    now: string;
    inPrefix: (formatted: string) => string;
    agoSuffix: (formatted: string) => string;
    days: (n: number) => string;
    hours: (n: number) => string;
    minutes: (n: number) => string;
    seconds: (n: number) => string;
  };
}

export interface Dictionary {
  locale: Locale;
  regex: RegexDictionary;
  cron: CronDictionary;
}

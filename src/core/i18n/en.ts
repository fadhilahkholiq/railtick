import type { Dictionary, Locale } from './types';

export const enDictionary: Dictionary = {
  locale: 'en',
  regex: {
    pattern: {
      title: 'Regular Expression',
      description: 'Root regular expression pattern',
      emptyDescription: 'Empty pattern (matches empty string at every position)',
    },
    alternative: {
      title: (index) => `Branch #${index + 1}`,
      description: 'Sequential chain of tokens that must all match in order',
      alternationTitle: 'Alternation',
      alternationDescription: (count) => `Matches any one of ${count} alternative branches`,
    },
    group: {
      nonCapturingTitle: 'Non-Capturing Group',
      nonCapturingDescription: 'Groups tokens together without storing a capture group',
      capturingTitle: (index) => `Group #${index}`,
      capturingDescription: (index) => `Captures the matched substring as group #${index}`,
      namedCapturingTitle: (name, index) => `Group ?<${name}> (#${index})`,
      namedCapturingDescription: (name, index) =>
        `Captures the matched substring under name "${name}" (index #${index})`,
      modifiersTitle: (flags) => `Modifier Group (?${flags})`,
      modifiersDescription: (flags) => `Applies local flags (${flags}) to the enclosed pattern`,
    },
    assertion: {
      startTitle: 'Start of String',
      startDescription: 'Asserts position at the start of the input string',
      startMultilineDescription: 'Asserts position at the start of the string or line (m flag)',
      endTitle: 'End of String',
      endDescription: 'Asserts position at the end of the input string',
      endMultilineDescription: 'Asserts position at the end of the string or line (m flag)',
      wordBoundaryTitle: 'Word Boundary',
      wordBoundaryDescription: 'Asserts a boundary between a word character and a non-word character',
      nonWordBoundaryTitle: 'Non-Word Boundary',
      nonWordBoundaryDescription: 'Asserts a position that is not a word boundary',
      positiveLookaheadTitle: 'Positive Lookahead',
      positiveLookaheadDescription: 'Asserts that what immediately follows matches the subpattern',
      negativeLookaheadTitle: 'Negative Lookahead',
      negativeLookaheadDescription: 'Asserts that what immediately follows does NOT match the subpattern',
      positiveLookbehindTitle: 'Positive Lookbehind',
      positiveLookbehindDescription: 'Asserts that what immediately precedes matches the subpattern',
      negativeLookbehindTitle: 'Negative Lookbehind',
      negativeLookbehindDescription:
        'Asserts that what immediately precedes does NOT match the subpattern',
    },
    characterClass: {
      title: 'Character Class',
      negatedTitle: 'Negated Character Class',
      description: (itemsSummary) => `Matches a single character from: ${itemsSummary}`,
      negatedDescription: (itemsSummary) => `Matches any single character NOT in: ${itemsSummary}`,
      rangeLabel: (from, to) => `${from} to ${to}`,
      intersectionLabel: 'Set intersection (&&)',
      subtractionLabel: 'Set subtraction (--)',
      stringDisjunctionLabel: 'String disjunction (\\q{...})',
    },
    characterSet: {
      anyTitle: 'Any Character',
      anyDescription: 'Matches any single character except line terminators (\\n, \\r)',
      anyDotAllDescription: 'Matches any single character including newlines (s flag)',
      digitTitle: 'Digit',
      digitDescription: 'Matches any ASCII digit (0–9)',
      nonDigitTitle: 'Non-Digit',
      nonDigitDescription: 'Matches any character that is not an ASCII digit ([^0-9])',
      wordTitle: 'Word Character',
      wordDescription: 'Matches any word character: letters, digits, or underscore ([A-Za-z0-9_])',
      nonWordTitle: 'Non-Word Character',
      nonWordDescription: 'Matches any character that is not a word character ([^A-Za-z0-9_])',
      spaceTitle: 'Whitespace',
      spaceDescription: 'Matches any whitespace character (spaces, tabs, line breaks)',
      nonSpaceTitle: 'Non-Whitespace',
      nonSpaceDescription: 'Matches any character that is not whitespace',
      unicodePropertyTitle: (property, negate) =>
        negate ? `Non-Unicode Property \\P{${property}}` : `Unicode Property \\p{${property}}`,
      unicodePropertyDescription: (property, negate) =>
        negate
          ? `Matches any character without Unicode property "${property}"`
          : `Matches any character with Unicode property "${property}"`,
    },
    character: {
      literalTitle: (display) => `Literal "${display}"`,
      literalDescription: (display, codePoint) =>
        `Matches the character "${display}" (${codePoint}) literally`,
      whitespaceCharNames: {
        tab: 'Tab (\\t)',
        newline: 'Newline (\\n)',
        carriageReturn: 'Carriage Return (\\r)',
        verticalTab: 'Vertical Tab (\\v)',
        formFeed: 'Form Feed (\\f)',
        nullByte: 'Null Byte (\\0)',
        space: 'Space',
      },
    },
    quantifier: {
      zeroOrMoreTitle: 'Zero or more (*)',
      oneOrMoreTitle: 'One or more (+)',
      optionalTitle: 'Optional (?)',
      exactTitle: (min) => `Exactly ${min} times ({${min}})`,
      atLeastTitle: (min) => `${min} or more times ({${min},})`,
      rangeTitle: (min, max) => `Between ${min} and ${max} times ({${min},${max}})`,
      greedyLabel: 'greedy',
      lazyLabel: 'lazy',
      description: (targetTitle, min, max, greedy) => {
        const mode = greedy ? 'greedy (matches as many as possible)' : 'lazy (matches as few as possible)';
        if (min === 0 && max === Infinity) {
          return `Repeats "${targetTitle}" 0 or more times, ${mode}`;
        }
        if (min === 1 && max === Infinity) {
          return `Repeats "${targetTitle}" 1 or more times, ${mode}`;
        }
        if (min === 0 && max === 1) {
          return `Matches "${targetTitle}" 0 or 1 time (optional), ${mode}`;
        }
        if (min === max) {
          return `Repeats "${targetTitle}" exactly ${min} times`;
        }
        if (max === Infinity) {
          return `Repeats "${targetTitle}" at least ${min} times, ${mode}`;
        }
        return `Repeats "${targetTitle}" between ${min} and ${max} times, ${mode}`;
      },
    },
    backreference: {
      numberedTitle: (ref) => `Backreference \\${ref}`,
      numberedDescription: (ref) =>
        `Matches the exact same text previously captured by group #${ref}`,
      namedTitle: (name) => `Backreference \\k<${name}>`,
      namedDescription: (name) =>
        `Matches the exact same text previously captured by named group "${name}"`,
    },
    errors: {
      emptySyntaxError: 'Invalid regular expression syntax',
      invalidPatternPrefix: 'Regex syntax error',
    },
  },
  cron: {
    segments: {
      second: { label: 'Second', description: 'Second of the minute (0–59)' },
      minute: { label: 'Minute', description: 'Minute of the hour (0–59)' },
      hour: { label: 'Hour', description: 'Hour of the day in 24-hour clock (0–23)' },
      dayOfMonth: { label: 'Day of Month', description: 'Day of the month (1–31)' },
      month: { label: 'Month', description: 'Month of the year (1–12 or JAN–DEC)' },
      dayOfWeek: { label: 'Day of Week', description: 'Day of the week (0–6/7 or SUN–SAT)' },
      year: { label: 'Year', description: 'Optional calendar year (e.g. 1970–2099)' },
    },
    dialects: {
      unix: {
        name: 'Standard Unix',
        summary: '5-field POSIX/Vixie cron (minute to day-of-week); supports 0 & 7 as Sunday.',
      },
      cloudflare: {
        name: 'Cloudflare Cron Triggers',
        summary: 'Strictly 5 fields evaluated in UTC; no Quartz ?, L, W, # tokens or @macros.',
      },
      github: {
        name: 'GitHub Actions',
        summary: '5-field POSIX cron evaluated in UTC; shortest practical schedule interval is ~5 minutes.',
      },
      quartz: {
        name: 'Quartz/Extended',
        summary: '6 or 7 fields (seconds + optional year); supports ?, L, W, and # modifiers.',
      },
    },
    segmentTokens: {
      every: (unit) => `Every ${unit.toLowerCase()}`,
      unspecified: 'No specific value (?)',
      lastDayOfMonth: 'Last day of the month (L)',
      lastWeekdayOfMonth: 'Last weekday (Mon–Fri) of the month (LW)',
      lastSpecificWeekday: (day) => `Last ${day} of the month`,
      nearestWeekday: (day) => `Nearest weekday (Mon–Fri) to day ${day}`,
      nthWeekday: (day, nth) => `${nth}${nth === 1 ? 'st' : nth === 2 ? 'nd' : nth === 3 ? 'rd' : 'th'} ${day} of the month`,
      stepFromStart: (step, unit) => `Every ${step} ${unit.toLowerCase()}(s)`,
      stepInRange: (step, start, end) => `Every ${step} from ${start} through ${end}`,
      range: (start, end) => `From ${start} through ${end}`,
      list: (items) => `At ${items.join(', ')}`,
      exact: (value) => `At ${value}`,
    },
    warnings: {
      domDowOrTrap: {
        title: 'DOM + DOW "OR" Trap',
        message:
          'Both Day of Month and Day of Week are restricted. In Unix, Cloudflare, and GitHub cron, the job runs when EITHER matches (logical OR), not only when both match.',
      },
      impossibleDate: {
        title: 'Impossible Calendar Date',
        message: (month, day) =>
          `Month ${month} never has ${day} days. This schedule will never match any valid calendar date.`,
      },
      leapDayOnly: {
        title: 'Leap Day Schedule',
        message: 'February 29 only occurs in leap years (every 4 years, with century exceptions).',
      },
      highFrequencyMinute: {
        title: 'High-Frequency Schedule',
        message: 'Runs every minute (1,440 times per day). Verify compute quotas and lock contention.',
      },
      highFrequencySecond: {
        title: 'Per-Second Schedule',
        message: 'Runs every second (86,400 times per day). Ensure execution overhead stays well below 1s.',
      },
      githubIntervalNote: {
        title: 'GitHub Actions Minimum Interval',
        message:
          'GitHub Actions scheduled workflows cannot reliably run more frequently than once every 5 minutes and may be delayed under load.',
      },
      quartzQuestionMarkNote: {
        title: 'Quartz "?" Convention',
        message:
          'Quartz requires "?" in either Day of Month or Day of Week when specifying the other field.',
      },
    },
    errors: {
      emptyExpression: 'Cron expression cannot be empty.',
      invalidFieldCount: (expected, actual) =>
        `Expected ${expected} space-separated fields, but found ${actual}.`,
      unsupportedToken: (token, dialect, field) =>
        `Token "${token}" in ${field} is not supported by the ${dialect} dialect.`,
      invalidFieldValue: (value, field, range) =>
        `Invalid value "${value}" for ${field} (expected ${range}).`,
      quartzMissingQuestionMark:
        'Quartz cron requires "?" in either Day of Month or Day of Week when both are constrained.',
      quartzBothQuestionMark:
        'Quartz cron does not allow "?" in both Day of Month and Day of Week simultaneously.',
      unsupportedMacro: (macro) =>
        `Macro "${macro}" is not supported in this dialect; expand it into explicit fields.`,
    },
    relativeTime: {
      now: 'now',
      inPrefix: (formatted) => `in ${formatted}`,
      agoSuffix: (formatted) => `${formatted} ago`,
      days: (n) => `${n}d`,
      hours: (n) => `${n}h`,
      minutes: (n) => `${n}m`,
      seconds: (n) => `${n}s`,
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  // Imported dynamically via index to avoid circular dependency
  return locale === 'en' ? enDictionary : enDictionary;
}

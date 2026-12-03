import { create } from 'zustand';
import type { Locale } from '../core/i18n';
import {
  DEFAULT_SITE_URL,
  SEO_METADATA,
  buildCanonicalUrl,
  buildLocalePathname,
  getLocaleFromPathname,
} from '../core/seo';
import {
  decodeSharePayload,
  encodeSharePayload,
  toCompactCronTests,
  toCompactRegexTests,
  type EncodeShareResult,
  type SharePayloadV1,
} from '../core/share';
import { useCronStore } from './useCronStore';
import { useRegexStore } from './useRegexStore';

export type WorkspaceMode = 'regex' | 'cron';

export interface WorkspaceToast {
  id: number;
  severity: 'info' | 'warning' | 'error';
  message: string;
}

export interface SetLocaleOptions {
  historyMode?: 'push' | 'replace' | 'none';
}

export interface WorkspaceState {
  mode: WorkspaceMode;
  locale: Locale;
  toast: WorkspaceToast | null;
  setMode: (mode: WorkspaceMode) => void;
  setLocale: (locale: Locale, options?: SetLocaleOptions) => void;
  showToast: (severity: WorkspaceToast['severity'], message: string) => void;
  dismissToast: () => void;
  hydrateFromHash: (rawHash: string) => boolean;
  serializeToHash: () => EncodeShareResult;
}

let toastCounter = 0;

function getInitialLocale(): Locale {
  if (typeof window === 'undefined') {
    return 'en';
  }
  return getLocaleFromPathname(window.location.pathname);
}

export function syncDocumentSeoTags(locale: Locale): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  const meta = SEO_METADATA[locale];
  document.documentElement.lang = meta.htmlLang;
  document.title = meta.title;

  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) {
    descEl.setAttribute('content', meta.description);
  }

  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) {
    const existingHref = canonicalEl.getAttribute('href') ?? '';
    let origin = DEFAULT_SITE_URL;
    try {
      if (existingHref) {
        origin = new URL(existingHref).origin;
      }
    } catch {
      origin = DEFAULT_SITE_URL;
    }
    canonicalEl.setAttribute('href', buildCanonicalUrl(origin, locale));
  }
}

function updateLocaleHistoryUrl(locale: Locale, historyMode: 'push' | 'replace'): void {
  if (typeof window === 'undefined') {
    return;
  }
  const targetPathname = buildLocalePathname(locale);
  if (window.location.pathname === targetPathname) {
    return;
  }
  const nextUrl = `${targetPathname}${window.location.hash}`;
  if (historyMode === 'push') {
    window.history.pushState(null, '', nextUrl);
  } else {
    window.history.replaceState(null, '', nextUrl);
  }
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  mode: 'regex',
  locale: getInitialLocale(),
  toast: null,

  setMode: (mode) => {
    set({ mode });
  },

  setLocale: (locale, options) => {
    const historyMode = options?.historyMode ?? 'push';
    set({ locale });
    useRegexStore.getState().rehumanize(locale);
    useCronStore.getState().recompute(locale);
    if (historyMode !== 'none') {
      updateLocaleHistoryUrl(locale, historyMode);
    }
    syncDocumentSeoTags(locale);
  },

  showToast: (severity, message) => {
    toastCounter += 1;
    set({ toast: { id: toastCounter, severity, message } });
  },

  dismissToast: () => {
    set({ toast: null });
  },

  hydrateFromHash: (rawHash) => {
    const decoded = decodeSharePayload(rawHash);
    if (!decoded.ok) {
      if (decoded.reason !== 'EMPTY') {
        get().showToast('warning', `Invalid share link: ${decoded.message} Loaded defaults.`);
      }
      return false;
    }

    const payload = decoded.payload;
    const nextLocale: Locale = payload.loc ?? get().locale;
    set({ mode: payload.m, locale: nextLocale });
    updateLocaleHistoryUrl(nextLocale, 'replace');
    syncDocumentSeoTags(nextLocale);

    if (payload.r) {
      useRegexStore.getState().hydrateFromRegexShare(payload.r, nextLocale);
    } else {
      useRegexStore.getState().rehumanize(nextLocale);
    }

    if (payload.k) {
      useCronStore.getState().hydrateFromCronShare(payload.k, nextLocale);
    } else {
      useCronStore.getState().recompute(nextLocale);
    }

    return true;
  },

  serializeToHash: () => {
    const { mode, locale } = get();
    const regexState = useRegexStore.getState();
    const cronState = useCronStore.getState();

    const payload: SharePayloadV1 = {
      v: 1,
      m: mode,
      loc: locale,
      ...(mode === 'regex'
        ? {
            r: {
              p: regexState.pattern,
              f: regexState.flags,
              t: regexState.sampleText,
              c: toCompactRegexTests(regexState.testCases),
            },
          }
        : {
            k: {
              e: cronState.expression,
              d: cronState.dialect,
              tz: [cronState.primaryTimeZone, cronState.secondaryTimeZone],
              b: cronState.baseDateIso,
              c: toCompactCronTests(cronState.testCases),
            },
          }),
    };

    const result = encodeSharePayload(payload);
    if (result.exceedsUrlWarning) {
      get().showToast(
        'warning',
        `Share URL is ${result.length} characters (> 4096). Some browsers or chat apps may truncate long URLs.`,
      );
    }
    return result;
  },
}));

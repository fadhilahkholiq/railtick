import type { Locale } from '../i18n';

export const DEFAULT_SITE_URL = 'https://railtick.pages.dev';

export interface SeoLocaleMetadata {
  locale: Locale;
  htmlLang: 'en' | 'id';
  ogLocale: 'en_US' | 'id_ID';
  ogAlternateLocale: 'id_ID' | 'en_US';
  path: '/' | '/id/';
  title: string;
  description: string;
  h1Title: string;
  h1Subtitle: string;
}

export const SEO_METADATA: Record<Locale, SeoLocaleMetadata> = {
  en: {
    locale: 'en',
    htmlLang: 'en',
    ogLocale: 'en_US',
    ogAlternateLocale: 'id_ID',
    path: '/',
    title: 'RailTick — Interactive Regex & Cron Visualizer',
    description:
      '100% client-side interactive Regex & Cron visualizer with SVG railroad diagrams, ReDoS Web Worker protection, multi-timezone schedule simulation, and calendar heatmaps.',
    h1Title: 'Interactive Regex & Cron Visualizer',
    h1Subtitle:
      '100% client-side AST railroad diagrams, ReDoS-safe testing, and multi-timezone cron simulation.',
  },
  id: {
    locale: 'id',
    htmlLang: 'id',
    ogLocale: 'id_ID',
    ogAlternateLocale: 'en_US',
    path: '/id/',
    title: 'RailTick — Visualizer Regex & Cron Interaktif',
    description:
      'Visualizer Regex & Cron 100% di browser dengan diagram rel SVG, proteksi ReDoS Web Worker, simulasi jadwal multi-zona waktu, dan peta panas kalender.',
    h1Title: 'Visualizer Regex & Cron Interaktif',
    h1Subtitle:
      'Berjalan 100% di browser lengkap dengan diagram railroad AST, patch keamanan ReDoS, dan simulasi cron lintas zona waktu.',
  },
};

export function normalizeSiteOrigin(origin: string): string {
  return origin.replace(/\/+$/, '');
}

export function getLocaleFromPathname(pathname: string): Locale {
  if (pathname === '/id' || pathname.startsWith('/id/')) {
    return 'id';
  }
  return 'en';
}

export function buildLocalePathname(locale: Locale): '/' | '/id/' {
  return locale === 'id' ? '/id/' : '/';
}

export function buildCanonicalUrl(siteOrigin: string, locale: Locale): string {
  const base = normalizeSiteOrigin(siteOrigin);
  return `${base}${buildLocalePathname(locale)}`;
}

export interface HreflangEntry {
  hrefLang: 'en' | 'id' | 'x-default';
  href: string;
}

export function buildHreflangLinks(siteOrigin: string): HreflangEntry[] {
  const base = normalizeSiteOrigin(siteOrigin);
  return [
    { hrefLang: 'en', href: `${base}/` },
    { hrefLang: 'id', href: `${base}/id/` },
    { hrefLang: 'x-default', href: `${base}/` },
  ];
}

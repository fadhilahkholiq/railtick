import { describe, expect, it } from 'vitest';
import enHtml from '../../index.html?raw';
import idHtml from '../../id/index.html?raw';
import robotsTxt from '../../public/robots.txt?raw';
import sitemapXml from '../../public/sitemap.xml?raw';
import {
  DEFAULT_SITE_URL,
  SEO_METADATA,
  buildCanonicalUrl,
  buildHreflangLinks,
  buildLocalePathname,
  getLocaleFromPathname,
} from '../../src/core/seo';

describe('SEO metadata, canonical & hreflang configuration', () => {
  it('maps pathnames and locales deterministically between / and /id/', () => {
    expect(getLocaleFromPathname('/')).toBe('en');
    expect(getLocaleFromPathname('/regex')).toBe('en');
    expect(getLocaleFromPathname('/id')).toBe('id');
    expect(getLocaleFromPathname('/id/')).toBe('id');

    expect(buildLocalePathname('en')).toBe('/');
    expect(buildLocalePathname('id')).toBe('/id/');

    expect(buildCanonicalUrl('https://example.com/', 'en')).toBe('https://example.com/');
    expect(buildCanonicalUrl('https://example.com/', 'id')).toBe('https://example.com/id/');

    expect(buildHreflangLinks(DEFAULT_SITE_URL)).toEqual([
      { hrefLang: 'en', href: `${DEFAULT_SITE_URL}/` },
      { hrefLang: 'id', href: `${DEFAULT_SITE_URL}/id/` },
      { hrefLang: 'x-default', href: `${DEFAULT_SITE_URL}/` },
    ]);
  });

  it('configures canonical, bidirectional hreflang, OG, and JSON-LD in index.html and id/index.html', () => {
    expect(enHtml).toContain('<html lang="en">');
    expect(enHtml).toContain('<link rel="canonical" href="__SITE_URL__/" />');
    expect(enHtml).toContain('<link rel="alternate" hreflang="en" href="__SITE_URL__/" />');
    expect(enHtml).toContain('<link rel="alternate" hreflang="id" href="__SITE_URL__/id/" />');
    expect(enHtml).toContain('<link rel="alternate" hreflang="x-default" href="__SITE_URL__/" />');
    expect(enHtml).toContain('<meta property="og:locale" content="en_US" />');
    expect(enHtml).toContain('application/ld+json');
    expect(enHtml).toContain(SEO_METADATA.en.title.replace('&', '&amp;'));

    expect(idHtml).toContain('<html lang="id">');
    expect(idHtml).toContain('<link rel="canonical" href="__SITE_URL__/id/" />');
    expect(idHtml).toContain('<link rel="alternate" hreflang="en" href="__SITE_URL__/" />');
    expect(idHtml).toContain('<link rel="alternate" hreflang="id" href="__SITE_URL__/id/" />');
    expect(idHtml).toContain('<link rel="alternate" hreflang="x-default" href="__SITE_URL__/" />');
    expect(idHtml).toContain('<meta property="og:locale" content="id_ID" />');
    expect(idHtml).toContain('application/ld+json');
  });

  it('includes valid robots.txt and multilingual sitemap.xml', () => {
    expect(robotsTxt).toContain('Sitemap:');
    expect(sitemapXml).toContain('<loc>https://railtick.pages.dev/</loc>');
    expect(sitemapXml).toContain('<loc>https://railtick.pages.dev/id/</loc>');
    expect(sitemapXml).toContain('hreflang="en"');
    expect(sitemapXml).toContain('hreflang="id"');
    expect(sitemapXml).toContain('hreflang="x-default"');
  });
});

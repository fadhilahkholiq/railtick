import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function normalizeUrl(raw: string | undefined): string {
  return (raw && raw.trim().length > 0 ? raw : 'https://railtick.pages.dev').replace(/\/+$/, '');
}

function railtickSeoPlugin(): Plugin {
  let siteUrl = 'https://railtick.pages.dev';

  return {
    name: 'railtick-seo-plugin',
    configResolved(config) {
      const envRecord = config.env as Record<string, string | undefined>;
      siteUrl = normalizeUrl(envRecord['VITE_SITE_URL']);
    },
    transformIndexHtml(html) {
      return html.replaceAll('__SITE_URL__', siteUrl);
    },
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const reqWithUrl = req as { url?: string };
        if (reqWithUrl.url === '/id') {
          reqWithUrl.url = '/id/';
        }
        next();
      });
    },
    generateBundle() {
      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${siteUrl}/</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/" />
    <xhtml:link rel="alternate" hreflang="id" href="${siteUrl}/id/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/" />
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${siteUrl}/id/</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/" />
    <xhtml:link rel="alternate" hreflang="id" href="${siteUrl}/id/" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/" />
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
</urlset>
`;
      const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), railtickSeoPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        id: 'id/index.html',
      },
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/scheduler') ||
            id.includes('node_modules/zustand')
          ) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/@codemirror') || id.includes('node_modules/@lezer')) {
            return 'codemirror';
          }
          if (id.includes('node_modules/cronstrue')) {
            return 'cronstrue-i18n';
          }
          if (
            id.includes('node_modules/@eslint-community/regexpp') ||
            id.includes('node_modules/croner') ||
            id.includes('node_modules/fflate')
          ) {
            return 'engines';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});

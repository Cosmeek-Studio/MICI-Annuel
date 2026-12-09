// Plugin Vite : injecte le contenu Sanity dans index.html et les pages légales (au build et à chaque page en développement).
import { loadContent, fetchContent } from './sanity.js';
import { renderPage, siteUrl } from './render.js';

const LEGAL = ['mentions-legales', 'politique-de-confidentialite', 'politique-des-cookies'];

export default function sanityContent() {
  let build = false, cached = null;
  return {
    name: 'mici-sanity-content',
    configResolved(c) { build = c.command === 'build'; },
    // robots.txt et plan du site, d'après Réglages → Référencement (indexation fermée tant qu'elle n'est pas autorisée).
    async generateBundle() {
      cached ||= await loadContent({ strict: process.env.SANITY_STRICT === '1' });
      const settings = cached.settings || {}, site = siteUrl(settings);
      const open = settings.indexing && site;
      this.emitFile({
        type: 'asset', fileName: 'robots.txt',
        source: open ? `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n` : 'User-agent: *\nDisallow: /\n',
      });
      if (site) {
        const urls = ['/', ...LEGAL.map((p) => `/legal/${p}`)].map((p) => `  <url><loc>${site}${p}</loc></url>`).join('\n');
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
      }
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        // Accueil, ou page légale (legal/<slug>.html : bandeau et pied de page seulement)
        const legal = ctx.filename.match(/\/legal\/([a-z-]+)\.html$/)?.[1] || null;
        const notFound = ctx.filename.endsWith('/404.html');
        if (!legal && !notFound && !ctx.filename.endsWith('/index.html')) return html;
        // build : une seule lecture, et échec franc si Sanity ne répond pas en production (SANITY_STRICT=1 sur Vercel)
        if (build) cached ||= await loadContent({ strict: process.env.SANITY_STRICT === '1' });
        const content = build ? cached : await fetchContent().catch(() => loadContent());
        return renderPage(html, content, { legal, notFound });
      },
    },
  };
}

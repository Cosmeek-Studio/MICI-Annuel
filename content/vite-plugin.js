// Plugin Vite : injecte le contenu Sanity dans index.html (au build et à chaque page en développement).
import { loadContent, fetchContent } from './sanity.js';
import { renderPage } from './render.js';

export default function sanityContent() {
  let build = false, cached = null;
  return {
    name: 'mici-sanity-content',
    configResolved(c) { build = c.command === 'build'; },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        if (!ctx.filename.endsWith('/index.html') || ctx.filename.includes('/legal/')) return html;
        // build : une seule lecture, et échec franc si Sanity ne répond pas en production (SANITY_STRICT=1 sur Vercel)
        if (build) cached ||= await loadContent({ strict: process.env.SANITY_STRICT === '1' });
        const content = build ? cached : await fetchContent().catch(() => loadContent());
        return renderPage(html, content);
      },
    },
  };
}

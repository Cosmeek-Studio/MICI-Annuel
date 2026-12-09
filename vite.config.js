import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import sanityContent from './content/vite-plugin.js';

const page = (p) => resolve(import.meta.dirname, p);

// En développement, /api/subscribe est servi par la même fonction que sur Vercel (api/subscribe.js).
// Variables lues dans .env.local (SANITY_WRITE_TOKEN, RESEND_API_KEY, MAIL_FROM).
const devApi = () => ({
  name: 'dev-api',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', import.meta.dirname, ''));
    server.middlewares.use('/api/subscribe', async (req, res) => {
      const { POST } = await server.ssrLoadModule('/api/subscribe.js');
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(`http://${req.headers.host}/api/subscribe`, {
        method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined,
      });
      const out = req.method === 'POST' ? await POST(request) : new Response(null, { status: 405 });
      res.statusCode = out.status;
      out.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await out.arrayBuffer()));
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [sanityContent(), devApi()],
  server: { host: true },
  build: {
    chunkSizeWarningLimit: 900, // three.js (scène 3D), chargé à part après la page
    assetsDir: '_app', // fichiers à empreinte (JS, CSS, polices) : cache immuable, voir vercel.json
    rollupOptions: {
      input: {
        main: page('index.html'),
        404: page('404.html'),
        'mentions-legales': page('legal/mentions-legales.html'),
        'politique-de-confidentialite': page('legal/politique-de-confidentialite.html'),
        'politique-des-cookies': page('legal/politique-des-cookies.html'),
      },
    },
  },
});

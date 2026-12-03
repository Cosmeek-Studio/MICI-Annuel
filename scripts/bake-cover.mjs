// Pré-rendu du fond de la carte « édition 2026 » : photo floutée + voile + grain + serpentin + halo.
// Ces calques (filtres SVG de bruit/déplacement, flous, modes de fusion) coûtaient très cher à chaque
// image du défilement : on les compose une fois ici, dans Chromium, et le site n'affiche qu'une image.
//   node scripts/bake-cover.mjs   → public/assets/cover-2026-1408.webp et -2112.webp
// Sources : design/cover-2026/ (photo.webp, line.svg, glow.svg). Requiert playwright et ffmpeg.
import { createRequire } from 'node:module';
import { readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright'); // résolu via NODE_PATH si installé globalement
const root = resolve(import.meta.dirname, '..');
const src = (f) => `http://bake.local/${f}`; // servi depuis design/cover-2026/ (voir page.route)
const W = 1408, H = 640;
const page = (bg) => `<!doctype html><style>
  html,body{margin:0;background:#0d0d12}
  .card{position:relative;width:${W}px;height:${H}px;overflow:hidden;isolation:isolate}
  .bg{position:absolute;inset:-5%} .bg img{width:100%;height:100%;object-fit:cover;filter:blur(7px)}
  .bg::after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.4)}
  .card::before{content:"";position:absolute;inset:0;z-index:1;opacity:.45;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
  .line,.glow{position:absolute;max-width:none}
  .line{z-index:2;left:calc(50% - 804.66px);top:calc(50% - 638.46px);width:1654.02px;height:1131.01px;filter:blur(1.2px)}
  .glow{z-index:3;left:calc(50% - 874.69px);top:calc(50% - 708.57px);width:1794.25px;height:1271.23px;mix-blend-mode:hard-light}
</style><div class="card"><div class="bg"><img src="${bg}"></div><img class="line" src="${src('line.svg')}"><img class="glow" src="${src('glow.svg')}"></div>`;

const browser = await chromium.launch();
for (const [dpr, q] of [[1, 82], [1.5, 85]]) {
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: dpr });
  await p.route('http://bake.local/**', (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    if (!f) return r.fulfill({ contentType: 'text/html', body: page(src('photo.webp')) });
    r.fulfill({ body: readFileSync(resolve(root, 'design/cover-2026', f)), contentType: f.endsWith('.svg') ? 'image/svg+xml' : 'image/webp' });
  });
  await p.goto('http://bake.local/', { waitUntil: 'load' });
  await p.waitForTimeout(300);
  const png = resolve(root, `cover-${dpr}.png`), out = resolve(root, `public/assets/cover-2026-${Math.round(W * dpr)}.webp`);
  await p.locator('.card').screenshot({ path: png });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', String(q), out]);
  rmSync(png);
  console.log('→', out);
}
await browser.close();

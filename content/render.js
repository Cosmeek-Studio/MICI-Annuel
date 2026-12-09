// Rendu HTML des sections à partir du contenu Sanity (au build). Le balisage reprend celui de la maquette :
// les classes CSS et les scripts du site sont inchangés, seul le contenu vient du CMS.
import { createImageUrlBuilder } from '@sanity/image-url';
import { SANITY } from './sanity.js';

const builder = createImageUrlBuilder({ projectId: SANITY.projectId, dataset: SANITY.dataset });

/* ---------- Texte ---------- */
export const esc = (s = '') => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lines = (s) => esc(s).replace(/\s*\n\s*/g, '<br /> ');
const paras = (s) => String(s || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
/** Un paragraphe : <p class="body">, plusieurs : <div class="prose">…</div> */
function text(s, { cls = '', center = false, wrap = 'prose' } = {}) {
  const ps = paras(s);
  if (!ps.length) return '';
  const p = (t) => `<p class="body${center ? ' center' : ''}">${lines(t)}</p>`;
  if (ps.length === 1 && !cls) return p(ps[0]);
  return `<div class="${[cls, wrap].filter(Boolean).join(' ')}">${ps.map(p).join('')}</div>`;
}
/** Traduction coréenne du titre, affichée avant le français (src/scramble.js) */
const ko = (s) => (s?.titleKo?.trim() ? ` data-ko="${esc(s.titleKo.trim())}"` : '');
const cta = (c, cls) => (c?.label && c?.href ? `<a class="chip ${cls}" href="${esc(c.href)}">${esc(c.label)} <i>↗</i></a>` : '');

/* ---------- Images ---------- */
const WIDTHS = [320, 480, 640, 800, 1080, 1280, 1600, 1920, 2400];
/** Dimensions utiles d'une image après recadrage Sanity */
function srcSize(img) {
  const d = img?.asset?.metadata?.dimensions || { width: 1600, height: 1000 };
  const c = img.crop || {};
  return { w: d.width * (1 - (c.left || 0) - (c.right || 0)), h: d.height * (1 - (c.top || 0) - (c.bottom || 0)) };
}
/** URL Sanity d'une image à la largeur w (ratio imposé = recadrage centré sur le point focal), format AVIF/WebP auto */
export function imgUrl(img, w, ratio) {
  let b = builder.image(img).width(Math.round(w)).auto('format').quality(78);
  if (ratio) b = b.height(Math.round(w / ratio)).fit('crop');
  return b.url();
}
/**
 * <img> responsive : srcset jusqu'à la définition d'origine, dimensions intrinsèques (pas de décalage de mise en page),
 * couleur dominante en fond pendant le chargement. `eager` pour une image visible dès l'ouverture.
 */
export function picture(img, { ratio, sizes = '100vw', cls = '', alt, eager = false, max = 2400, style = '' } = {}) {
  if (!img?.asset) return '';
  const s = srcSize(img), r = ratio || s.w / s.h;
  const ws = WIDTHS.filter((w) => w < Math.min(s.w, max));
  ws.push(Math.round(Math.min(s.w, max, ratio ? s.h * ratio : Infinity)));
  const set = [...new Set(ws)].map((w) => `${imgUrl(img, w, ratio)} ${w}w`).join(', ');
  const base = ws[Math.min(2, ws.length - 1)];
  const bg = img.asset.metadata?.palette?.dominant?.background;
  const st = [bg && `background-color:${bg}`, style].filter(Boolean).join(';');
  return `<img${cls ? ` class="${cls}"` : ''} src="${imgUrl(img, base, ratio)}" srcset="${set}" sizes="${sizes}" width="${base}" height="${Math.round(base / r)}" alt="${esc(alt ?? img.alt ?? '')}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${st ? ` style="${st}"` : ''} />`;
}

/* Largeurs d'affichage (maquette 1440px, gouttières 16px) */
const SZ = {
  half: '(max-width: 860px) calc(100vw - 32px), min(50vw - 24px, 696px)',
  side: '(max-width: 860px) min(340px, 100vw - 32px), (max-width: 1100px) 37vw, min(24vw, 340px)',
  third: '(max-width: 860px) calc(100vw - 32px), min(33vw - 24px, 459px)',
  three8: '(max-width: 860px) calc(100vw - 32px), min(37.5vw - 16px, 518px)',
  card: '(max-width: 560px) calc(100vw - 32px), (max-width: 1100px) calc(50vw - 24px), min(25vw - 20px, 340px)',
};
const RATIO = { sm: 340 / 272, mid: 340 / 249, wide: 340 / 191, sq: 1, tall: 340 / 425 };

/* ---------- Sections ---------- */
function head(settings = {}) {
  const t = esc(settings.title || 'MICI Challenge'), d = esc(settings.description || '');
  return `<title>${t}</title>
  <meta name="description" content="${d}" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="fr_FR" />${settings.shareImage ? `\n  <meta property="og:image" content="${esc(settings.shareImage)}?w=1200&amp;h=630&amp;fit=crop" />` : ''}
  <link rel="preconnect" href="https://cdn.sanity.io" crossorigin />
  <script>document.documentElement.classList.add('js'${settings.ticker?.enabled === false ? ", 'no-ticker'" : ''});</script>`;
}

function ticker(t) {
  if (!t || t.enabled === false) return '';
  return `<div class="ticker" id="ticker">
    <div class="ticker__inner">
      <div class="ticker__text">
        ${t.lead ? `<span>${esc(t.lead)}</span>` : ''}
        ${t.dim ? `<span class="dim">${esc(t.dim)}</span>` : ''}
        ${t.tail ? `<span>${esc(t.tail)}</span>` : ''}
      </div>
      ${t.cta?.label ? `<a class="ticker__link" href="${esc(t.cta.href || '#')}">${esc(t.cta.label)} <i>↗</i></a>` : ''}
    </div>
    <button class="ticker__close" id="tickerClose" aria-label="Fermer le bandeau">
      <img src="/assets/7d5b2.svg" alt="" width="12" height="12" />
    </button>
  </div>`;
}

function editionTabs(editions, current) {
  return editions.map((e) => `<button class="chip chip--edition${e.year === current ? ' is-active' : ''}" role="tab" data-edition="${e.year}" aria-label="Édition ${e.year}" aria-selected="${e.year === current}"><span>EDITION</span>${e.year}</button>`).join('\n      ');
}

function intro(s = {}) {
  return `<section class="intro" id="intro">
      <div class="container intro__top">
        <img class="intro__title" src="/assets/cc8ca.svg" alt="MICI CHALLENGE" width="1408" height="123" />
        <div class="intro__body">
          <div class="stack stack--12 stack--center">
            ${s.pill ? `<span class="pill">${esc(s.pill)}</span>` : ''}
            <h2 class="h-32 center"${ko(s)}>${lines(s.title)}</h2>
          </div>
          ${paras(s.text).map((p) => `<p class="body center">${lines(p)}</p>`).join('')}
        </div>
      </div>
    </section>`;
}

function concept(s = {}) {
  return `<section class="concept container" id="concept">
      <div class="stack stack--12">
        ${s.pill ? `<span class="pill">${esc(s.pill)}</span>` : ''}
        <div class="grid8 concept__head">
          <h2 class="h-52"${ko(s)}>${lines(s.title)}</h2>
          <div class="concept__lede prose">${paras(s.text).map((p) => `<p class="body">${lines(p)}</p>`).join('')}</div>
        </div>
      </div>
      <div class="grid8 concept__grid">
        <figure class="media reveal concept__photo">${picture(s.photo, { ratio: 696 / 870, sizes: SZ.half })}</figure>
        <div class="concept__side">
          ${s.sideImage ? `<figure class="media media--sq reveal">${picture(s.sideImage, { ratio: 1, sizes: SZ.side })}</figure>` : ''}
          <div class="stack stack--12">
            ${s.sidePill ? `<span class="pill pill--orange">${esc(s.sidePill)}</span>` : ''}
            ${text(s.sideText)}
          </div>
        </div>
      </div>
    </section>`;
}

function cover(s = {}) {
  return `<section class="cover container" id="edition-2026">
      <div class="cover__card reveal">
        <!-- fond pré-composé (photo, grain, serpentin, halo) : scripts/bake-cover.mjs -->
        <img class="cover__bg" src="/assets/cover-2026-1408.webp" srcset="/assets/cover-2026-1408.webp 1408w, /assets/cover-2026-2112.webp 2112w" sizes="(min-width: 1440px) 1408px, 100vw" alt="" width="1408" height="640" loading="lazy" decoding="async" />
        <img class="cover__frame" src="/assets/d0bec.svg" alt="" width="950" height="542" loading="lazy" />
        <div class="cover__content">
          <div class="stack stack--24 stack--center">
            <div class="stack stack--12 stack--center">
              ${s.pill ? `<span class="pill pill--coral">${esc(s.pill)}</span>` : ''}
              <h2 class="h-36 center"${ko(s)}>${lines(s.title)}</h2>
            </div>
            <div class="cover__text prose">${paras(s.text).map((p) => `<p class="body center">${lines(p)}</p>`).join('')}</div>
          </div>
          ${cta(s.cta, 'chip--teal')}
        </div>
      </div>
    </section>`;
}

function experience(s = {}) {
  const items = (s.items || []).map((it, i) => {
    const mid = i === 1;
    return `<article class="xp${mid ? ' xp--mid' : ''}">
          <figure class="media${mid ? ' media--sq' : ''} reveal">${picture(it.image, { ratio: mid ? 1 : 340 / 425, sizes: SZ.third })}</figure>
          <div class="stack stack--${mid ? 12 : 8}">
            ${it.label ? `<span class="pill pill--mint">${esc(it.label)}</span>` : ''}
            ${it.text ? `<p class="body">${lines(it.text)}</p>` : ''}
          </div>
        </article>`;
  }).join('\n        ');
  return `<section class="experience container">
      <div class="stack stack--24 stack--center">
        <div class="stack stack--12 stack--center">
          ${s.pill ? `<span class="pill">${esc(s.pill)}</span>` : ''}
          <h2 class="h-52 center"${ko(s)}>${lines(s.title)}</h2>
        </div>
        ${paras(s.text).map((p) => `<p class="body center experience__lede">${lines(p)}</p>`).join('')}
      </div>
      <div class="experience__grid">
        ${items}
      </div>
    </section>`;
}

function celltrion(s = {}) {
  return `<section class="celltrion container" id="celltrion">
      <div class="grid8">
        <figure class="celltrion__visual reveal">
          ${picture(s.image, { sizes: SZ.three8 })}
          <div class="celltrion__logo"><span class="celltrion__mark" role="img" aria-label="Celltrion Healthcare"><img src="/assets/6ac36.svg" alt="" /><img src="/assets/acb29.svg" alt="" /></span></div>
        </figure>
        <div class="celltrion__panel">
          <div class="celltrion__inner">
            <div class="stack stack--24">
              <div class="stack stack--12">
                ${s.pill ? `<span class="pill pill--lime">${esc(s.pill)}</span>` : ''}
                <h2 class="h-36"${ko(s)}>${lines(s.title)}</h2>
              </div>
              ${text(s.text, { cls: 'celltrion__text' })}
            </div>
            ${cta(s.cta, 'chip--dark')}
          </div>
        </div>
      </div>
    </section>`;
}

function signup(s = {}) {
  return `<section class="next container" id="inscription">
      <div class="grid8">
        <figure class="media next__photo reveal">${picture(s.image, { ratio: 518 / 350, sizes: SZ.three8 })}</figure>
        <div class="next__panel">
          <div class="next__inner">
            <div class="stack stack--24">
              <div class="stack stack--12">
                ${s.pill ? `<span class="pill pill--orange">${esc(s.pill)}</span>` : ''}
                <h2 class="h-36"${ko(s)}>${lines(s.title)}</h2>
              </div>
              ${text(s.text)}
            </div>
            <div class="next__form">
              <form class="newsletter" id="newsletter" novalidate data-success="${esc(s.success || 'Merci !')}">
                <input type="email" id="email" name="email" autocomplete="email" maxlength="254" placeholder="${esc(s.placeholder || 'Votre adresse mail')}" aria-label="Adresse mail" required />
                <input class="newsletter__trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
                <button type="submit" class="chip chip--brown">${esc(s.button || 'S’inscrire')}</button>
              </form>
              <p class="newsletter__msg" id="nlMsg" role="status"></p>
            </div>
          </div>
        </div>
      </div>
    </section>`;
}

function galleryCard(c) {
  const sp = c.speaker;
  const images = c.images?.length ? c.images : sp?.portrait ? [sp.portrait] : [];
  const format = c.format || 'sm', ratio = RATIO[format] || RATIO.sm;
  const title = c.title || sp?.name || '';
  const alt = (img) => img.alt ?? (sp ? sp.name : '');
  let media = '';
  if (images.length > 1) {
    media = `<figure class="media media--${format} slider" data-slider aria-label="${esc(title || 'Galerie d’images')}">
              <div class="slider__track">${images.map((im) => picture(im, { ratio, sizes: SZ.card, alt: alt(im), max: 1200 })).join('')}</div>
            </figure>`;
  } else if (images.length) {
    media = `<figure class="media media--${format}">${picture(images[0], { ratio, sizes: SZ.card, alt: alt(images[0]), max: 1200 })}</figure>`;
  }
  const isSpeaker = !!sp && !c.text;
  let body;
  if (isSpeaker) {
    body = `<div class="card__txt card__txt--tight">
              <h3>${esc(title)}</h3>
              ${sp.role ? `<p class="body">${esc(sp.role)}</p>` : ''}
              ${sp.city ? `<p class="loc">${esc(sp.city)}</p>` : ''}
            </div>`;
  } else {
    const inner = `<h3>${esc(title)}</h3>${text(c.text)}`;
    body = c.cta?.label
      ? `<div class="card__txt card__txt--cta"><div class="card__txt">${inner}</div>${cta(c.cta, 'chip--neutral')}</div>`
      : `<div class="card__txt">${inner}</div>`;
  }
  return `<article class="card" data-type="${esc((c.categories || []).join(' '))}">
            ${media}
            ${body}
          </article>`;
}

function gallery(items = []) {
  // répartition initiale en 4 colonnes dans l'ordre du Studio ; src/main.js la rééquilibre (colonne la plus courte d'abord)
  const cols = [[], [], [], []];
  items.filter(Boolean).forEach((c, i) => cols[i % 4].push(galleryCard(c)));
  return `<section class="archive" id="archive">
      <div class="archive__filters" role="group" aria-label="Filtrer la galerie">
        <span class="archive__label">Filtres</span>
        <div class="archive__pills">
          <button class="pill pill--filter" data-filter="edition" aria-pressed="false">PRÉCÉDENTES ÉDITIONS</button>
          <button class="pill pill--filter" data-filter="speaker" aria-pressed="false">INTERVENANTS</button>
          <button class="pill pill--filter" data-filter="photo" aria-pressed="false">PHOTOS</button>
        </div>
      </div>
      <div class="archive__grid" id="archiveGrid">
        ${cols.map((c) => `<div class="col">\n          ${c.join('\n          ')}\n        </div>`).join('\n        ')}
      </div>
    </section>`;
}

function faq(s = {}) {
  const items = (s.items || []).map((it, i) => `<div class="acc__item${i === 0 ? ' is-open' : ''}">
                <button class="acc__q" aria-expanded="${i === 0}"><span>${esc(it.question)}</span><i></i></button>
                <div class="acc__a"><p class="body">${lines(it.answer)}</p></div>
              </div>`).join('\n              ');
  return `<section class="faq-block" id="faq">
      <div class="container">
        <div class="grid8 faq">
          <div class="faq__panel">
            ${s.pill ? `<span class="pill pill--pink">${esc(s.pill)}</span>` : ''}
            <div class="acc" id="acc">
              ${items}
            </div>
          </div>
          <figure class="media faq__visual reveal">${picture(s.image, { ratio: 1, sizes: SZ.three8 })}</figure>
        </div>
      </div>
    </section>`;
}

function footer(s = {}) {
  const social = [['facebook', 'Facebook', 'd3ed6.svg'], ['linkedin', 'LinkedIn', 'c9e61.svg']]
    .map(([k, label, icon]) => `<a href="${esc(s[k] || '#')}" aria-label="${label}"${s[k] ? ' target="_blank" rel="noopener"' : ''}><img src="/assets/${icon}" alt="" width="32" height="32" /></a>`).join('\n          ');
  return `<footer class="footer" id="footer">
    <div class="footer__card">
      <div class="footer__left">
        <img class="footer__logo" src="/assets/0954c.svg" alt="Celltrion Healthcare" width="191.143" height="48" loading="lazy" />
        <div class="footer__addr">
          <b>${esc(s.company)}</b>
          <p>${s.address ? `<span>${esc(s.address)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</p>
        </div>
      </div>
      <div class="footer__social">
        <span class="pill pill--lime">NOUS SUIVRE</span>
        <div class="footer__icons">
          ${social}
        </div>
      </div>
    </div>
    <div class="footer__bottom">
      <img class="footer__big" src="/assets/03fa3.svg" alt="MICI CHALLENGE" width="1408" height="123" loading="lazy" />
      <div class="footer__legal">
        <div><a href="legal/mentions-legales.html">Mentions légales</a><a href="legal/politique-de-confidentialite.html">Politique de confidentialité</a><a href="legal/politique-des-cookies.html">Politique des cookies</a></div>
        <span>${esc(s.legalCode)}</span>
      </div>
    </div>
  </footer>`;
}

/* ---------- Données du plateau 3D (lues par src/stage/editions.js) ---------- */
const ART = { wall: 2048, tvA: 1024, tvB: 1024, monitor: 1024, deskA: 2048, deskB: 2048, lecternArt: 1536, deskTV: 1024 };
function stageData(content) {
  // Portrait de l'édition (direction artistique de l'année), à défaut le portrait par défaut ; vignette carrée 86 px (×2 écrans denses).
  const photo = (s, year) => {
    const img = (s.portraits || []).find((p) => p?.year === year && p.image?.asset)?.image || s.portrait;
    return img?.asset ? { photo: imgUrl(img, 192, 1), ...(img.alt ? { alt: img.alt } : {}) } : {};
  };
  const team = (t = {}, year) => ({
    label: t.label || 'Équipe', tag: t.tag || '', color: t.color || '#9b7bff',
    speakers: (t.speakers || []).filter(Boolean).map((s) => ({
      name: s.name, role: s.role || '', city: s.city || '', ...photo(s, year),
    })),
  });
  const editions = {};
  for (const e of content.editions || []) {
    const art = {};
    for (const [k, w] of Object.entries(ART)) if (e[k]?.asset) art[k === 'lecternArt' ? 'lectern' : k] = imgUrl(e[k], Math.min(w, e[k].asset.metadata?.dimensions?.width || w));
    editions[e.year] = {
      year: e.year, theme: e.theme || '', lectern: e.lectern?.length ? e.lectern : [e.theme || ''], date: e.date || String(e.year), time: e.time || '',
      teamA: team(e.teamA, e.year), teamB: team(e.teamB, e.year), teaser: e.teaserFile || e.teaserUrl || '', summary: e.summary || '',
      debates: (e.debates || []).map((d) => ({ q: d.question, a: d.conclusion || '' })),
      set: e.set || 'classic', leds: { right: e.ledsRight || 'A' }, art,
    };
  }
  const years = Object.keys(editions).map(Number);
  const current = years.includes(content.home?.currentEdition) ? content.home.currentEdition : Math.max(...years);
  return { editions, current };
}

/** Remplace les marqueurs <!--@nom--> d'index.html par le contenu rendu. */
export function renderPage(html, content) {
  const { settings = {}, home = {} } = content;
  const data = stageData(content);
  const blocks = {
    head: head(settings),
    ticker: ticker(settings.ticker),
    editions: editionTabs((content.editions || []).filter((e) => data.editions[e.year]), data.current),
    main: [intro(home.intro), concept(home.concept), cover(home.cover), experience(home.experience), celltrion(home.celltrion), signup(home.signup), gallery(home.gallery), faq(home.faq)].join('\n\n    '),
    footer: footer(settings),
    data: `<script type="application/json" id="stage-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  };
  return html.replace(/<!--@(\w+)-->/g, (m, k) => (k in blocks ? blocks[k] : m));
}

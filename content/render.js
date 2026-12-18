// Rendu HTML des sections à partir du contenu Sanity (au build). Le balisage reprend celui de la maquette :
// les classes CSS et les scripts du site sont inchangés, seul le contenu vient du CMS.
import { createImageUrlBuilder } from '@sanity/image-url';
import { SANITY } from './sanity.js';
import { daysUntil, countdownText } from '../src/countdown.js';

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
/* ---------- Liens ---------- */
// Résolveur unique des boutons (lien typé du Studio). Une édition ouvre le plateau sur son année (#edition-AAAA, src/main.js).
const LEGAL_PAGES = [['mentions-legales', 'Mentions légales'], ['politique-de-confidentialite', 'Politique de confidentialité'], ['politique-des-cookies', 'Politique des cookies']];
const LEGACY_ANCHORS = { '#edition-2026': '#edition-a-venir' }; // anciens liens texte, jusqu'à la migration « typed-links »
/** Sections absentes de la page (formulaire d'inscription masqué) : les liens vers elles disparaissent */
let HIDDEN_SECTIONS = new Set();
export function linkHref(l) {
  switch (l?.kind) {
    case 'section': return l.section && !HIDDEN_SECTIONS.has(l.section) ? `#${l.section}` : '';
    case 'edition': return l.editionYear ? `#edition-${l.editionYear}` : '';
    case 'legal': return l.legal ? `legal/${l.legal}.html` : '';
    case 'url': return l.url || '';
    case 'email': return l.email ? `mailto:${l.email}` : '';
    default: return l?.href ? LEGACY_ANCHORS[l.href] || l.href : '';
  }
}
/* Page en cours de rendu : l'accueil, ou une page légale (legal/<slug>.html) qui consomme le même bandeau et le même pied de page. */
let PAGE = { legal: null, notFound: false };
/** Adresse vue depuis la page en cours : depuis une page légale, les ancres visent l'accueil et les pages légales sont voisines. */
const local = (href) => {
  if (PAGE.notFound) return href.startsWith('#') ? `/${href}` : href.replace(/^legal\//, '/legal/');
  if (!PAGE.legal) return href;
  if (href.startsWith('#')) return `../index.html${href}`;
  return href.replace(/^legal\//, '');
};
/** Attributs d'un lien : adresse, et ouverture dans un nouvel onglet pour un site externe */
const linkAttrs = (l, { newTab = false } = {}) => {
  const href = local(linkHref(l));
  const blank = /^https?:/.test(href) || (newTab && !href.startsWith('#') && !href.startsWith('mailto:'));
  return href ? `href="${esc(href)}"${blank ? ' target="_blank" rel="noopener"' : ''}` : '';
};

/**
 * Texte enrichi du Studio (shared.ts, richText) : paragraphes, gras, liens typés.
 * `inline` : paragraphes en <span> (dans un <label>) ; `newTab` : les pages du site s'ouvrent à côté (formulaire en cours).
 */
function rich(blocks = [], { inline = false, newTab = false } = {}) {
  const tag = inline ? 'span' : 'p';
  return (blocks || []).filter((b) => b?._type === 'block').map((b) => {
    const defs = Object.fromEntries((b.markDefs || []).map((d) => [d._key, d]));
    const html = (b.children || []).map((c) => {
      let h = esc(c.text || '').replace(/\n/g, '<br />');
      for (const m of c.marks || []) {
        if (m === 'strong') h = `<strong>${h}</strong>`;
        else if (defs[m]) { const a = linkAttrs(defs[m], { newTab }); if (a) h = `<a ${a}>${h}</a>`; }
      }
      return h;
    }).join('');
    return html.trim() ? `<${tag}>${html}</${tag}>` : '';
  }).filter(Boolean).join(inline ? '<br />' : '');
}
const cta = (c, cls) => (c?.label && linkHref(c) ? `<a class="chip ${cls}" ${linkAttrs(c)}>${esc(c.label)} <i>↗</i></a>` : '');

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
/* ---------- En-tête, navigation (communs à toutes les pages) ---------- */
/** Adresse publique du site : Réglages → Adresse du site, sinon l'adresse de production Vercel (au build). */
export function siteUrl(settings = {}) {
  const v = settings.siteUrl || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  return v.replace(/\/$/, '');
}
/** Chemin public de la page en cours (cleanUrls Vercel : sans .html) */
const pagePath = () => (PAGE.legal ? `/legal/${PAGE.legal}` : '/');
/** Balises communes : indexation (Réglages → Référencement), lien canonique, icônes, classes de départ. */
function seo(settings = {}) {
  const site = siteUrl(settings);
  const icon = (url, media = '') => [
    `<link rel="icon" type="image/png" sizes="32x32" href="${esc(url)}?w=32&amp;h=32&amp;fit=crop&amp;fm=png"${media} />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${esc(url)}?w=192&amp;h=192&amp;fit=crop&amp;fm=png"${media} />`,
  ].join('\n  ');
  return [
    settings.indexing ? '' : '<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />',
    site && !PAGE.notFound ? `<link rel="canonical" href="${esc(site + pagePath())}" />` : '',
    settings.favicon ? icon(settings.favicon, settings.faviconDark ? ' media="(prefers-color-scheme: light)"' : '') : '',
    settings.faviconDark ? icon(settings.faviconDark, ' media="(prefers-color-scheme: dark)"') : '',
    settings.favicon ? `<link rel="apple-touch-icon" href="${esc(settings.favicon)}?w=180&amp;h=180&amp;fit=crop&amp;fm=png" />` : '',
    `<script>document.documentElement.classList.add('js'${settings.ticker?.enabled === false ? ", 'no-ticker'" : ''});</script>`,
  ].filter(Boolean).join('\n  ');
}
function head(settings = {}) {
  const t = esc(settings.title || ''), d = esc(settings.description || ''), site = siteUrl(settings);
  return `<title>${t}</title>
  <meta name="description" content="${d}" />
  ${seo(settings)}
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="fr_FR" />${site ? `\n  <meta property="og:url" content="${esc(site)}/" />` : ''}${settings.shareImage ? `
  <meta property="og:image" content="${esc(settings.shareImage)}?w=1200&amp;h=630&amp;fit=crop" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />` : ''}
  <link rel="preconnect" href="https://cdn.sanity.io" crossorigin />`;
}

// Navigation : Réglages → Navigation. Valeurs d'avant la migration « site-defaults », tant qu'elle n'a pas été lancée.
const NAV_BEFORE_MIGRATION = [['LE CONCEPT', 'concept'], ['L’initiative Celltrion', 'celltrion'], ['FAQ', 'faq'], ['INSCRIPTION', 'inscription']]
  .map(([label, section]) => ({ label, kind: 'section', section }));
function nav(settings = {}) {
  const items = settings.nav?.length ? settings.nav : NAV_BEFORE_MIGRATION;
  const logo = PAGE.legal || PAGE.notFound
    ? `<a class="nav__logo" href="${PAGE.legal ? '../index.html' : '/'}" aria-label="MICI Challenge — retour à l’accueil">`
    : `<a class="nav__logo" id="navLogo" href="#stage" aria-label="MICI Challenge — revenir au plateau">`;
  return `<nav class="nav" id="nav">
    ${logo}<img src="/assets/df82b.svg" alt="" width="121.6" height="25.2042" /></a>
    <div class="nav__right">
      ${items.filter((l) => l.label && linkHref(l)).map((l) => `<a class="chip chip--nav" ${linkAttrs(l)}>${esc(l.label)}</a>`).join('\n      ')}
    </div>
  </nav>`;
}

/* ---------- Page 404 (Réglages → Page 404) ---------- */
function notFound(n = {}) {
  return `<main class="legal not-found">
    <header class="container legal-hero">
      <div class="grid8 legal-hero__head">
        <div class="stack stack--12 legal-hero__title">
          <span class="pill">Erreur 404</span>
          <h1 class="h-52">${esc(n.title || 'Cette page n’existe pas.')}</h1>
        </div>
        <div class="stack stack--24 legal-hero__intro">
          ${n.text ? `<p class="body">${lines(n.text)}</p>` : ''}
          ${cta(n.cta?.label ? n.cta : { label: 'Revenir au plateau', kind: 'section', section: 'stage' }, 'chip--dark')}
        </div>
      </div>
    </header>
  </main>`;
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
      ${t.cta?.label && linkHref(t.cta) ? `<a class="ticker__link" ${linkAttrs(t.cta)}>${esc(t.cta.label)} <i>↗</i></a>` : ''}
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
            ${pill(s.pill, s.pillKo)}
            <h2 class="h-32 center">${lines(s.title)}</h2>
          </div>
          ${paras(s.text).map((p) => `<p class="body center">${lines(p)}</p>`).join('')}
        </div>
      </div>
    </section>`;
}

/** Étiquette de section. Avec une traduction coréenne, elle s'affiche en coréen puis se retourne vers le français (src/labelflip.js). */
function pill(text, ko, mod = '') {
  if (!text) return '';
  const cls = `pill${mod ? ` pill--${mod}` : ''}`;
  return ko?.trim() ? `<span class="${cls} pill--flip" data-ko="${esc(ko.trim())}">${esc(text)}</span>` : `<span class="${cls}">${esc(text)}</span>`;
}

function concept(s = {}) {
  return `<section class="concept container" id="concept">
      <div class="stack stack--12">
        ${pill(s.pill, s.pillKo)}
        <div class="grid8 concept__head">
          <h2 class="h-52">${lines(s.title)}</h2>
          <div class="concept__lede prose">${paras(s.text).map((p) => `<p class="body">${lines(p)}</p>`).join('')}</div>
        </div>
      </div>
      <div class="grid8 concept__grid">
        <figure class="media reveal concept__photo">${picture(s.photo, { ratio: 696 / 870, sizes: SZ.half })}</figure>
        <div class="concept__side">
          ${s.sideImage ? `<figure class="media media--sq reveal">${picture(s.sideImage, { ratio: 1, sizes: SZ.side })}</figure>` : ''}
          <div class="stack stack--12">
            ${pill(s.sidePill, s.sidePillKo, 'orange')}
            ${text(s.sideText)}
          </div>
        </div>
      </div>
    </section>`;
}

/* Édition à venir : teaser dans la direction artistique de l'édition annoncée (Figma « P3 · Teaser 2027 — Compte à rebours »).
   Le logo, le damier et les biseaux sont des éléments graphiques de la maquette (public/assets/teaser-*.svg) ; tout le texte vient du Studio. */
const MARKERS = ['grey', 'yellow', 'red'];
/** Bloc biseauté de la maquette : biseau, contenu, biseau retourné */
const bevel = (color, inner, cls) => `<span class="cover__bevel cover__bevel--${color}${cls ? ` ${cls}` : ''}"><img src="/assets/teaser-slant-${color}.svg" alt="" width="8" height="24" /><span>${inner}</span><img class="cover__flip" src="/assets/teaser-slant-${color}.svg" alt="" width="8" height="24" /></span>`;
function cover(s = {}) {
  const days = daysUntil(s.date);
  const teams = [s.teamA, s.teamB].filter(Boolean);
  const vs = s.versus ? `<p class="cover__mono cover__mono--dim">${esc(s.versus)}</p>` : '';
  const infos = (s.infos || []).filter((i) => i?.label && i?.value).slice(0, 3);
  const c = s.cta;
  return `<section class="cover container" id="edition-a-venir">
      <div class="cover__card reveal">
        <div class="cover__side">
          <div class="cover__top">
            <img class="cover__logo" src="/assets/teaser-logo-27.svg" alt="" width="223" height="48" loading="lazy" />
            ${teams.length ? `<div class="cover__match">
              ${s.matchLabel ? `<p class="cover__mono cover__mono--dim">${esc(s.matchLabel)}</p>` : ''}
              ${teams.map((t) => `<p class="cover__team">${esc(t)}</p>`).join(vs)}
            </div>` : ''}
          </div>
          <div class="cover__finish">
            <div class="cover__damier"><img src="/assets/teaser-damier.svg" alt="" width="1552" height="106" loading="lazy" /></div>
            <div class="cover__count">
              ${days != null ? `<p class="cover__mono">${esc(s.countdownLabel)}</p>
              <p class="cover__days" data-countdown="${esc(s.date)}">${countdownText(days)}</p>` : ''}
            </div>
          </div>
        </div>
        <div class="cover__main">
          <div class="cover__content">
            ${s.pill ? `<p class="cover__tag" data-anim="up">${bevel('grey', '<img src="/assets/teaser-flag.svg" alt="" width="9" height="8" />')}${bevel('yellow', esc(s.pill))}</p>` : ''}
            <h2 class="cover__title">${lines(s.title)}</h2>
            ${paras(s.text).map((p) => `<p class="cover__text" data-anim="up">${lines(p)}</p>`).join('')}
            ${c?.label && linkHref(c) ? `<a class="cover__cta" data-anim="up" ${linkAttrs(c)}><img src="/assets/teaser-cta-slant.svg" alt="" width="27" height="48" /><span>${esc(c.label)}<img src="/assets/teaser-arrow.svg" alt="" width="26" height="26" /></span></a>` : ''}
          </div>
          ${infos.length ? `<dl class="cover__infos" data-anim="up">
            ${infos.map((i) => `<div class="cover__info">
              <dt class="cover__mono cover__mono--dim"><i class="cover__marker cover__marker--${MARKERS.includes(i.marker) ? i.marker : 'grey'}"></i>${esc(i.label)}</dt>
              <dd class="cover__value">${esc(i.value)}</dd>
            </div>`).join('\n            ')}
          </dl>` : ''}
        </div>
      </div>
    </section>`;
}

/* Inscription à une édition : grand formulaire (Figma « MICI Annuelle », nœud 2422:142), dans la direction artistique du site.
   Affiché seulement si « Afficher le formulaire » est coché dans le Studio. Les champs sont fixes (api/register.js les valide) :
   leurs libellés sont dans le code ; tout le reste (titre, spécialités, mentions, cases à cocher, bouton) vient du Studio. */
const BOOKING_FIELDS = [
  { name: 'lastName', label: 'Nom', required: true, autocomplete: 'family-name', max: 80 },
  { name: 'firstName', label: 'Prénom', required: true, autocomplete: 'given-name', max: 80 },
  { name: 'specialty', label: 'Spécialité', required: true, select: true },
  { name: 'email', label: 'E-mail', required: true, type: 'email', autocomplete: 'email', max: 254 },
  { name: 'postalCode', label: 'Code postal', autocomplete: 'postal-code', inputmode: 'numeric', max: 5, pattern: '[0-9]{5}' },
  { name: 'phone', label: 'Rappel de l’évènement', placeholder: 'Numéro de téléphone', type: 'tel', autocomplete: 'tel', max: 20, note: true },
];
function bookingField(f, s) {
  const id = `bk-${f.name}`, describedBy = [f.note && s.phoneNote ? `${id}-note` : '', `${id}-err`].filter(Boolean).join(' ');
  const common = `id="${id}" name="${f.name}" class="field__input"${f.required ? ' required' : ''} aria-describedby="${describedBy}"`;
  const control = f.select
    ? `<select ${common}>
                  <option value="" disabled selected>${esc(f.label)}</option>
                  ${(s.specialties || []).filter(Boolean).map((o) => `<option>${esc(o)}</option>`).join('')}
                </select>`
    : `<input ${common} type="${f.type || 'text'}" placeholder="${esc(f.placeholder || f.label)}" autocomplete="${f.autocomplete}"${f.inputmode ? ` inputmode="${f.inputmode}"` : ''}${f.pattern ? ` pattern="${f.pattern}"` : ''} maxlength="${f.max}" />`;
  return `<div class="field">
                <label class="field__label" for="${id}">${esc(f.label)}${f.required ? '<span aria-hidden="true">*</span>' : ''}</label>
                ${control}
                ${f.note && s.phoneNote ? `<p class="field__note" id="${id}-note">${esc(s.phoneNote)}</p>` : ''}
                <p class="field__err" id="${id}-err"></p>
              </div>`;
}
function booking(s) {
  if (!s?.enabled) return ''; // section absente (null dans la réponse GROQ) ou masquée
  const consents = (s.consents || []).filter((c) => c?._key && c.text?.length);
  return `<section class="booking container${s.image?.asset ? '' : ' booking--solo'}" id="reservation">
      <div class="grid8">
        ${s.image?.asset ? `<figure class="media booking__visual reveal">${picture(s.image, { sizes: SZ.three8 })}</figure>` : ''}
        <div class="booking__panel">
          <div class="booking__inner">
            <div class="stack stack--24">
              <div class="stack stack--12">
                ${pill(s.pill, s.pillKo, 'orange')}
                <h2 class="h-36">${lines(s.title)}</h2>
              </div>
              ${text(s.text)}
            </div>
            <form class="booking__form" id="booking" novalidate>
              <div class="booking__fields">
              ${BOOKING_FIELDS.map((f) => bookingField(f, s)).join('\n              ')}
              </div>
              ${s.notice?.length ? `<div class="booking__legal">${rich(s.notice, { newTab: true })}</div>` : ''}
              ${consents.length ? `<div class="booking__consents">
                ${consents.map((c) => `<div class="booking__consent">
                  <label class="booking__check">
                    <input type="checkbox" name="consents" value="${esc(c._key)}"${c.required ? ' required' : ''} aria-describedby="bk-${esc(c._key)}-err" />
                    <span class="booking__box" aria-hidden="true"></span>
                    <span>${rich(c.text, { inline: true, newTab: true })}</span>
                  </label>
                  <p class="field__err" id="bk-${esc(c._key)}-err"></p>
                </div>`).join('\n                ')}
              </div>` : ''}
              <input class="newsletter__trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
              <button type="submit" class="chip chip--brown booking__submit">${esc(s.button || 'Je participe')} <i>→</i></button>
              <p class="booking__msg" role="status"></p>
            </form>
            <div class="booking__done" id="bookingDone" tabindex="-1" hidden>
              <p class="h-32">${lines(s.success)}</p>
            </div>
          </div>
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
            ${pill(it.label, it.labelKo, 'mint')}
            ${it.text ? `<p class="body">${lines(it.text)}</p>` : ''}
          </div>
        </article>`;
  }).join('\n        ');
  return `<section class="experience container">
      <div class="stack stack--24 stack--center">
        <div class="stack stack--12 stack--center">
          ${pill(s.pill, s.pillKo)}
          <h2 class="h-52 center">${lines(s.title)}</h2>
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
                ${pill(s.pill, s.pillKo, 'lime')}
                <h2 class="h-36">${lines(s.title)}</h2>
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
                ${pill(s.pill, s.pillKo, 'orange')}
                <h2 class="h-36">${lines(s.title)}</h2>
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
            ${pill(s.pill, s.pillKo, 'pink')}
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
  // Réseau non renseigné dans les Réglages : pas d'icône (pas de lien mort)
  const social = [['facebook', 'Facebook', 'd3ed6.svg'], ['linkedin', 'LinkedIn', 'c9e61.svg']].filter(([k]) => s[k])
    .map(([k, label, icon]) => `<a href="${esc(s[k])}" aria-label="${label}" target="_blank" rel="noopener"><img src="/assets/${icon}" alt="" width="32" height="32" /></a>`).join('\n          ');
  const legal = LEGAL_PAGES.map(([slug, label]) => `<a href="${local(`legal/${slug}.html`)}"${PAGE.legal === slug ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<footer class="footer" id="footer">
    <div class="footer__card">
      <div class="footer__left">
        <img class="footer__logo" src="/assets/0954c.svg" alt="Celltrion Healthcare" width="191.143" height="48" loading="lazy" />
        <div class="footer__addr">
          <b>${esc(s.company)}</b>
          <p>${s.address ? `<span>${esc(s.address)}</span>` : ''}${s.phone ? `<span>${esc(s.phone)}</span>` : ''}</p>
        </div>
      </div>
      ${social ? `<div class="footer__social">
        <span class="pill pill--lime">NOUS SUIVRE</span>
        <div class="footer__icons">
          ${social}
        </div>
      </div>` : ''}
    </div>
    <div class="footer__bottom">
      <img class="footer__big" src="/assets/03fa3.svg" alt="MICI CHALLENGE" width="1408" height="123" loading="lazy" />
      <div class="footer__legal">
        <div>${legal}</div>
        <span>${esc(s.legalCode)}</span>
      </div>
    </div>
  </footer>`;
}

/* ---------- Données du plateau 3D (lues par src/stage/editions.js) ---------- */
const ART = { wall: 2048, tvA: 1024, tvB: 1024, monitor: 1024, deskA: 2048, deskB: 2048, lecternArt: 1536, deskTV: 1024 };
// Lien vidéo saisi dans le Studio -> adresse lisible par le lecteur ou par une iframe.
// Dropbox : lien de partage -> fichier brut ; YouTube / Vimeo : page -> lecteur intégré.
function videoSrc(url) {
  if (!url) return '';
  let u; try { u = new URL(url); } catch { return ''; }
  const host = u.hostname.replace(/^www\./, '');
  if (host.endsWith('dropbox.com')) { u.searchParams.delete('dl'); u.searchParams.set('raw', '1'); return u.href; }
  const yt = host === 'youtu.be' ? u.pathname.slice(1) : /(^|\.)youtube\.com$/.test(host) && u.pathname === '/watch' ? u.searchParams.get('v') : null;
  if (yt) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`;
  const vimeo = host === 'vimeo.com' && u.pathname.match(/^\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return u.href;
}

function stageData(content) {
  // « photo » est déjà le bon portrait pour l'édition (résolu dans content/query.js) ; vignette carrée 86 px (×2 écrans denses).
  const team = (t = {}) => ({
    label: t.label || 'Équipe', tag: t.tag || '', color: t.color || '#9b7bff',
    speakers: (t.speakers || []).filter(Boolean).map((s) => ({
      name: s.name, role: s.role || '', city: s.city || '',
      ...(s.photo?.asset ? { photo: imgUrl(s.photo, 192, 1) } : {}), // vignette décorative : le nom est écrit à côté
    })),
  });
  const editions = {};
  for (const e of content.editions || []) {
    const art = {};
    for (const [k, w] of Object.entries(ART)) if (e[k]?.asset) art[k === 'lecternArt' ? 'lectern' : k] = imgUrl(e[k], Math.min(w, e[k].asset.metadata?.dimensions?.width || w));
    editions[e.year] = {
      year: e.year, theme: e.theme || '', lectern: e.lectern?.length ? e.lectern : [e.theme || ''], date: e.date || String(e.year), time: e.time || '',
      teamA: team(e.teamA), teamB: team(e.teamB),
      // troisième équipe (2022, 2023) : pupitre central du décor « studio ». Sans intervenant, ou sur un autre décor,
      // elle est ignorée et le pupitre central garde le résumé de l'édition.
      ...(e.teamC?.speakers?.length && e.set === 'studio' ? { teamC: team(e.teamC) } : {}),
      teaser: videoSrc(e.teaserUrl || e.teaserFile), poster: e.teaserPoster?.asset ? imgUrl(e.teaserPoster, 1600) : '', summary: e.summary || '',
      debates: (e.debates || []).map((d) => ({ q: d.question, a: d.conclusion || '' })),
      set: e.set || 'classic', leds: { right: e.ledsRight || 'A' }, art,
    };
  }
  const years = Object.keys(editions).map(Number);
  const current = years.includes(content.home?.currentEdition) ? content.home.currentEdition : Math.max(...years);
  return { editions, current };
}

/**
 * Remplace les marqueurs <!--@nom--> par le contenu rendu.
 * `page.legal` : slug d'une page légale (legal/<slug>.html) ; `page.notFound` : page 404. Ces pages n'utilisent que
 * les blocs communs (balises, bandeau, navigation, pied de page) et, pour la 404, son contenu.
 */
export function renderPage(html, content, page = {}) {
  PAGE = { legal: page.legal || null, notFound: !!page.notFound };
  const { settings = {}, home = {} } = content;
  // Formulaire d'inscription masqué : les liens vers sa section (menu, boutons) disparaissent, sur toutes les pages.
  HIDDEN_SECTIONS = new Set(home.registration?.enabled ? [] : ['reservation']);
  const shared = { seo: seo(settings), ticker: ticker(settings.ticker), nav: nav(settings), footer: footer(settings) };
  if (PAGE.legal || PAGE.notFound) {
    const blocks = { ...shared, ...(PAGE.notFound ? { notfound: notFound(settings.notFound || {}) } : {}) };
    return html.replace(/<!--@(\w+)-->/g, (m, k) => (k in blocks ? blocks[k] : m));
  }
  const data = stageData(content);
  const blocks = {
    ...shared,
    head: head(settings),
    editions: editionTabs((content.editions || []).filter((e) => data.editions[e.year]), data.current),
    main: [intro(home.intro), concept(home.concept), cover(home.cover), booking(home.registration), experience(home.experience), celltrion(home.celltrion), signup(home.signup), gallery(home.gallery), faq(home.faq)].join('\n\n    '),
    data: `<script type="application/json" id="stage-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`,
  };
  return html.replace(/<!--@(\w+)-->/g, (m, k) => (k in blocks ? blocks[k] : m));
}

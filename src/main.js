// Typographies de la section « Édition à venir » (direction artistique 2027)
import '@fontsource/archivo/latin-800.css';
import '@fontsource/archivo/latin-900-italic.css';
import '@fontsource/chivo-mono/latin-400.css';
import { EDITIONS, DEFAULT_EDITION } from './stage/editions.js';
import { initSliders } from './slider.js';
import { mountPlayer } from './player.js';
import { scrollToTop } from './smooth.js';
import { prepareFlip } from './labelflip.js';
import { daysUntil, countdownText } from './countdown.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Bandeau / nav ---------- */
const ticker = $('#ticker');
// bandeau fermé : la nav et la page remontent d'autant
$('#tickerClose')?.addEventListener('click', () => { ticker.classList.add('is-hidden'); document.documentElement.classList.add('no-ticker'); });
$('#navLogo').addEventListener('click', (e) => { e.preventDefault(); scrollToTop(); closeAll(); });

/* ---------- Édition à venir : compte à rebours ---------- */
// Le chiffre écrit au build date du dernier déploiement : il est recalculé ici, au jour du visiteur.
$$('[data-countdown]').forEach((el) => { const n = daysUntil(el.dataset.countdown); if (n != null) el.textContent = countdownText(n); });

/* ---------- Hero 3D ---------- */
const canvas = $('#stage3d');
const hs = Object.fromEntries($$('.hotspot').map((el) => [el.dataset.action, el]));
const hint = $('#hint');
const panel = $('#stagePanel'), panelBody = $('#panelBody');
const teaser = $('#teaser'), teaserFrame = $('#teaserFrame');
let stage = null, open = null, year = DEFAULT_EDITION, unmountPlayer = null;
// Lien vers une édition (#edition-AAAA, bouton « Vers : Édition » du Studio) : le plateau s'ouvre sur cette année.
const hashYear = (hash) => { const y = hash.match(/^#edition-(\d{4})$/)?.[1]; return y && EDITIONS[y] ? +y : null; };
year = hashYear(location.hash) ?? year;

function setHotspots(pos) {
  for (const [k, el] of Object.entries(hs)) {
    // pas de position : rien à montrer sur ce plateau (équipe centrale d'une édition à deux équipes)
    const p = pos[k]; el.hidden = !p; if (!p) { el.classList.remove('is-on'); continue; }
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.classList.toggle('is-on', p.visible && !open);
  }
}

// Le moteur 3D (three.js) est chargé à part : la page s'affiche et répond sans l'attendre.
import('./stage3d.js').then(({ createStage }) => {
  stage = createStage(canvas, {
    edition: year,
    onReady: () => canvas.classList.add('is-ready'),
    onHotspots: setHotspots,
    onHover: (name) => { for (const [k, el] of Object.entries(hs)) el.classList.toggle('is-hover', k === name); },
  });
  stage.onInteract(() => hint.classList.add('is-hidden'));
  stage.onClick((name) => act(name));
  if (open) stage.view(open);
}).catch((err) => {
  console.warn('WebGL indisponible, affichage du rendu statique.', err);
  Object.values(hs).forEach((el) => (el.hidden = true));
  hint.hidden = true;
});

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function teamHTML(ed, team) {
  const head = `<span class="pill" style="background:${team.color}">${esc(team.label)} ${esc(team.tag)}</span>
    <h3>Les intervenants</h3>`;
  if (!team.speakers.length) return `${head}<p class="body">La composition de cette équipe sera bientôt en ligne.</p>`;
  // Une ligne par intervenant : vignette carrée (portrait aux couleurs de l'édition, à défaut initiales), nom, spécialité, ville.
  const thumb = (s) => s.photo
    ? `<img class="speakers__photo" src="${esc(s.photo)}" alt="" width="86" height="86" loading="lazy" decoding="async" />`
    : `<span class="speakers__photo speakers__photo--initials" style="background:${team.color}" aria-hidden="true">${esc(s.name.replace(/^(Pr|Dr)\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join(''))}</span>`;
  return `${head}
    <ul class="speakers">${team.speakers.map((s) => `<li>${thumb(s)}<div><b>${esc(s.name)}</b>${s.role ? `<span>${esc(s.role)}</span>` : ''}${s.city ? `<small>${esc(s.city)}</small>` : ''}</div></li>`).join('')}</ul>`;
}
function debatesHTML(list) {
  if (!list?.length) return '';
  return `<h4 class="debates__title">Rappel des débats</h4>
    <ol class="debates">${list.map((d, i) => `<li><span class="debates__num">${String(i + 1).padStart(2, '0')}</span><div><b>${esc(d.q)}</b><p>${esc(d.a)}</p></div></li>`).join('')}</ol>`;
}
function summaryHTML(ed) {
  return `<span class="pill pill--orange">Édition ${ed.year}</span>
    <h3>${esc(ed.theme)}</h3>
    <p class="body stage-panel__meta">${esc(ed.date)} · ${esc(ed.time)}</p>
    ${ed.summary.split(/\n\s*\n/).filter((t) => t.trim()).map((t) => `<p class="body">${esc(t.trim())}</p>`).join('')}${debatesHTML(ed.debates)}
    <a class="chip chip--lime" href="#archive">VOIR LES ARCHIVES <i>↗</i></a>`;
}
function teaserHTML(ed) {
  const src = ed.teaser;
  if (!src) return `<div class="teaser__empty"><b>MICI Challenge ${ed.year}</b><span>Le best-of de cette édition sera bientôt disponible.</span></div>`;
  return `<iframe src="${esc(src)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Best-of MICI Challenge ${ed.year}"></iframe>`;
}

function act(name) {
  const ed = EDITIONS[year];
  if (open === name) return;
  closeAll(false);
  open = name; hint.classList.add('is-hidden'); stage?.view(name);
  if (name === 'teaser') {
    // fichier vidéo (.mp4/.webm, Dropbox compris) : lecteur maison ; sinon intégration YouTube/Vimeo
    if (/\.(mp4|webm)(\?|$)/i.test(ed.teaser || '')) unmountPlayer = mountPlayer(teaserFrame, { src: ed.teaser, poster: ed.poster, year: ed.year, theme: ed.theme });
    else teaserFrame.innerHTML = teaserHTML(ed);
    teaser.hidden = false; requestAnimationFrame(() => teaser.classList.add('is-open')); $('#teaserClose').focus(); return; }
  panelBody.innerHTML = name === 'summary' ? summaryHTML(ed) : teamHTML(ed, ed[name] || ed.teamA);
  panel.dataset.side = name === 'teamB' ? 'left' : 'right';
  panel.classList.toggle('stage-panel--wide', name === 'summary' && !!ed.debates?.length);
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add('is-open'));
}
function closeAll(goHome = true) {
  if (!open) return; open = null;
  panel.classList.remove('is-open'); panel.hidden = true;
  teaser.classList.remove('is-open'); teaser.hidden = true; unmountPlayer?.(); unmountPlayer = null; teaserFrame.innerHTML = '';
  if (goHome) stage?.view('home');
}
for (const [k, el] of Object.entries(hs)) {
  el.addEventListener('click', () => act(k));
  el.addEventListener('pointerenter', () => stage?.hover(k));
  el.addEventListener('pointerleave', () => stage?.hover(null));
}
$('#panelClose').addEventListener('click', () => closeAll());
$('#teaserClose').addEventListener('click', () => closeAll());
teaser.addEventListener('click', (e) => { if (e.target === teaser) closeAll(); });
panelBody.addEventListener('click', (e) => { if (e.target.closest('a')) closeAll(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });

/* ---------- Onglets d'éditions ---------- */
const tabs = $$('.chip--edition');
const prog = $('#editionsProgress');
function setEdition(y) {
  if (String(y) !== String(year)) closeAll();
  year = +y;
  tabs.forEach((t) => { const on = t.dataset.edition === String(y); t.classList.toggle('is-active', on); t.setAttribute('aria-selected', on); });
  const el = tabs.find((t) => t.dataset.edition === String(y)), box = el.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect();
  // halo centré sur l'onglet actif, débordant de chaque côté sans dépasser la ligne
  const gap = tabs.length > 1 ? (box.width - tabs.reduce((w, t) => w + t.offsetWidth, 0)) / (tabs.length - 1) : 0;
  const halo = Math.max(12, Math.min(56, gap * 0.6)), l = Math.max(0, r.left - box.left - halo), rt = Math.min(box.width, r.right - box.left + halo);
  prog.style.setProperty('--halo', halo + 'px'); prog.style.left = l + 'px'; prog.style.width = rt - l + 'px';
  stage?.setEdition(y);
}
tabs.forEach((t) => {
  t.addEventListener('click', () => setEdition(t.dataset.edition));
  // les visuels d'une édition sont préchargés dès que son onglet est survolé ou ciblé
  for (const ev of ['pointerenter', 'focus']) t.addEventListener(ev, () => stage?.preload(t.dataset.edition));
});
addEventListener('resize', () => setEdition(year));
document.fonts?.ready.then(() => setEdition(year));
setEdition(year);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href*="#edition-"]');
  const y = a && a.pathname === location.pathname && hashYear(a.hash);
  if (!y || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  setEdition(y); scrollToTop(); history.pushState(null, '', a.hash);
});
addEventListener('popstate', () => { const y = hashYear(location.hash); if (y) setEdition(y); });

/* ---------- Galerie : filtres + colonnes rééquilibrées ---------- */
// Ordre des cartes : celui du Studio (Page d'accueil → Galerie), réparti ligne par ligne au build.
// Les cartes affichées (toutes, ou celles des filtres actifs) sont redistribuées dans les colonnes,
// la plus courte d'abord, pour ne pas laisser de trous.
const grid = $('#archiveGrid');
initSliders(grid); // cartes à plusieurs images : le carrousel reste attaché à sa carte quand elle change de colonne
const cols = $$('.col', grid);
const cards = $$('.card', grid);
const filters = $$('.pill--filter');
cards.forEach((c) => { c._col = cols.indexOf(c.parentElement); c._row = [...c.parentElement.children].indexOf(c); });
const reading = [...cards].sort((a, b) => a._row - b._row || a._col - b._col);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Nombre de colonnes réellement rendues. Tant que la grille n'est pas mise en page
// (feuille de style pas encore appliquée, cas observé sur Safari au rechargement),
// la valeur calculée vaut « none » ou « repeat(...) » au lieu d'une liste de largeurs
// en px : on renvoie alors null pour ne pas tout empiler dans une seule colonne.
const colCount = () => {
  const t = getComputedStyle(grid).gridTemplateColumns;
  return /^[\d.]+px( [\d.]+px)*$/.test(t) ? t.split(' ').length : null;
};
let lastCols = 0; // première mise en page dès que la grille est mesurable

function layoutGallery(animate) {
  const on = filters.filter((f) => f.classList.contains('is-on')).map((f) => f.dataset.filter);
  const n = Math.min(colCount() || lastCols, cols.length);
  lastCols = n;
  const shown = reading.filter((c) => !on.length || c.dataset.type.split(' ').some((t) => on.includes(t)));
  cards.forEach((c) => { c.classList.toggle('is-hidden', !shown.includes(c)); c.classList.remove('is-entering'); });
  cols.forEach((col) => col.replaceChildren());
  const gap = parseFloat(getComputedStyle(cols[0]).rowGap) || 0;
  const h = Array(n).fill(0);
  // hauteurs mesurées avant redistribution (les cartes gardent leur largeur de colonne)
  const heights = new Map(shown.map((c) => [c, c.offsetHeight]));
  shown.forEach((c) => {
    const i = h.indexOf(Math.min(...h));
    cols[i].appendChild(c);
    h[i] += (heights.get(c) || c.offsetHeight) + gap;
  });
  cards.filter((c) => !shown.includes(c)).forEach((c) => cols[0].appendChild(c));
  if (animate && !reduced) {
    shown.forEach((c, i) => { c.style.setProperty('--d', Math.min(i, 8) * 45 + 'ms'); void c.offsetWidth; c.classList.add('is-entering'); });
  }
}
let switching;
filters.forEach((f) => f.addEventListener('click', () => {
  const on = f.classList.toggle('is-on');
  f.setAttribute('aria-pressed', on);
  clearTimeout(switching);
  if (reduced) { layoutGallery(false); return; }
  grid.classList.add('is-switching');
  switching = setTimeout(() => { layoutGallery(true); grid.classList.remove('is-switching'); }, 200);
}));
// Recalée dès que la largeur de la grille change (premier rendu, chargement de la CSS
// ou des polices, redimensionnement) plutôt que sur une mesure unique au démarrage.
const syncCols = () => { const n = colCount(); if (n && n !== lastCols) layoutGallery(false); };
new ResizeObserver(syncCols).observe(grid);
addEventListener('resize', syncCols);
addEventListener('load', syncCols);
addEventListener('pageshow', syncCols);
syncCols();
document.fonts?.ready.then(() => lastCols && layoutGallery(false)); // hauteurs de texte définitives

/* ---------- FAQ ---------- */
const items = $$('.acc__item');
const setOpen = (it, open) => { it.classList.toggle('is-open', open); $('.acc__q', it).setAttribute('aria-expanded', open); };
items.forEach((it) => {
  setOpen(it, it.classList.contains('is-open'));
  $('.acc__q', it).addEventListener('click', () => {
    const open = it.classList.contains('is-open');
    items.forEach((o) => setOpen(o, false));
    if (!open) setOpen(it, true);
  });
});

/* ---------- Newsletter ---------- */
// Envoi à api/subscribe.js (enregistrement dans Sanity + notification). Champ piège « website » et délai de saisie : anti-spam.
const form = $('#newsletter'), email = $('#email'), msg = $('#nlMsg'), sendBtn = $('button', form);
const formShown = performance.now();
const NL_ERRORS = {
  email: 'Merci de saisir une adresse mail valide.',
  rate: 'Trop d’essais : merci de réessayer dans quelques minutes.',
  default: 'L’inscription n’a pas pu être enregistrée. Merci de réessayer.',
};
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (form.classList.contains('is-sending')) return;
  const value = email.value.trim();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  email.classList.toggle('is-error', !valid);
  if (!valid) { msg.textContent = NL_ERRORS.email; email.focus(); return; }
  form.classList.add('is-sending'); sendBtn.disabled = true; form.setAttribute('aria-busy', 'true');
  msg.textContent = 'Envoi…';
  try {
    const res = await fetch('/api/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: value, website: form.elements.website.value, t: Math.round(performance.now() - formShown) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(), { code: data.error });
    msg.textContent = form.dataset.success;
    form.reset();
  } catch (err) {
    email.classList.toggle('is-error', err.code === 'email');
    msg.textContent = NL_ERRORS[err.code] || NL_ERRORS.default;
  } finally {
    form.classList.remove('is-sending'); sendBtn.disabled = false; form.removeAttribute('aria-busy');
  }
});

/* ---------- Inscription à l'édition ---------- */
// Formulaire affiché depuis le Studio (Page d'accueil → Inscription à l'édition). Envoi à api/register.js, qui refait
// les mêmes contrôles ; champ piège « website » et délai de saisie : anti-spam. Une fois inscrit, le message du Studio remplace le formulaire.
const booking = $('#booking');
if (booking) {
  const shownAt = performance.now();
  const done = $('#bookingDone'), bMsg = $('.booking__msg', booking), bBtn = $('.booking__submit', booking);
  const NAME = /^\p{L}[\p{L}\p{M} '’.-]*$/u;
  const CHECKS = {
    lastName: [(v) => v && NAME.test(v), 'Merci d’indiquer votre nom.'],
    firstName: [(v) => v && NAME.test(v), 'Merci d’indiquer votre prénom.'],
    specialty: [(v) => !!v, 'Merci de choisir votre spécialité.'],
    email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Merci de saisir une adresse mail valide.'],
    postalCode: [(v) => !v || /^\d{5}$/.test(v.replace(/\s/g, '')), 'Le code postal compte 5 chiffres.'],
    phone: [(v) => !v || /^\+?\d{9,15}$/.test(v.replace(/[\s.()-]/g, '')), 'Merci de vérifier ce numéro de téléphone.'],
    consents: [(v, el) => !el.required || el.checked, 'Cette case est obligatoire pour vous inscrire.'],
  };
  const SERVER_ERRORS = {
    fields: 'Merci de vérifier les champs signalés.',
    closed: 'Les inscriptions à cette édition sont closes.',
    rate: 'Trop d’essais : merci de réessayer dans quelques minutes.',
    default: 'L’inscription n’a pas pu être enregistrée. Merci de réessayer.',
  };
  const controls = [...booking.elements].filter((el) => CHECKS[el.name]);
  const errorOf = (el) => (CHECKS[el.name][0](el.value.trim(), el) ? '' : CHECKS[el.name][1]);
  const setError = (el, msg) => {
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    const out = document.getElementById(el.getAttribute('aria-describedby').split(' ').pop());
    if (out) out.textContent = msg;
  };
  // Une erreur signalée s'efface dès que le champ est corrigé ; un champ texte rempli est vérifié en le quittant.
  controls.forEach((el) => {
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => { if (el.hasAttribute('aria-invalid')) setError(el, errorOf(el)); });
    if (el.tagName === 'INPUT' && el.type !== 'checkbox') el.addEventListener('blur', () => { if (el.value.trim()) setError(el, errorOf(el)); });
  });
  booking.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (booking.classList.contains('is-sending')) return;
    const bad = controls.filter((el) => { const m = errorOf(el); setError(el, m); return !!m; });
    if (bad.length) { bMsg.textContent = SERVER_ERRORS.fields; bad[0].focus(); return; }
    const f = booking.elements;
    const payload = {
      ...Object.fromEntries(['lastName', 'firstName', 'specialty', 'email', 'postalCode', 'phone'].map((k) => [k, f[k].value.trim()])),
      consents: controls.filter((el) => el.type === 'checkbox' && el.checked).map((el) => el.value),
      website: f.website.value,
      t: Math.round(performance.now() - shownAt),
    };
    booking.classList.add('is-sending'); bBtn.disabled = true; booking.setAttribute('aria-busy', 'true');
    bMsg.textContent = 'Envoi…';
    try {
      const res = await fetch('/api/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(), { code: data.error, fields: data.fields || [] });
      booking.hidden = true; done.hidden = false; done.focus();
    } catch (err) {
      // Champs refusés par le serveur : signalés comme ceux vérifiés ici (« consent:<clé> » = case à cocher)
      const refused = (err.fields || []).map((n) => (n.startsWith('consent:')
        ? controls.find((el) => el.type === 'checkbox' && el.value === n.slice(8))
        : f[n])).filter(Boolean);
      refused.forEach((el) => setError(el, CHECKS[el.name][1]));
      refused[0]?.focus();
      bMsg.textContent = SERVER_ERRORS[err.code] || SERVER_ERRORS.default;
    } finally {
      booking.classList.remove('is-sending'); bBtn.disabled = false; booking.removeAttribute('aria-busy');
    }
  });
}

/* ---------- Apparitions au scroll ---------- */
// Titres et textes montent en fondu, dans l'ordre de lecture.
// Étiquettes bilingues : le coréen se retourne vers l'arrière et révèle le français (src/labelflip.js).
// Sans animation (réduire les animations), seul le français s'affiche.
// Elles attendent d'avoir dépassé le tiers bas de l'écran : on est déjà dans la section quand elles se retournent.
if (!reduced) {
  const flipIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target._play(0);
    flipIO.unobserve(e.target);
  }), { rootMargin: '0px 0px -35% 0px' });
  $$('main .pill--flip').forEach((el) => {
    el.dataset.anim = 'flip';
    el._play = prepareFlip(el);
    flipIO.observe(el);
  });
}
$$('main h2, main .pill:not(.pill--filter):not(.pill--flip), main .body, main .card h3, main .loc, main a.chip, .newsletter, .archive__filters, .acc__item, .footer__card, .footer__legal')
  .filter((el) => !el.closest('.acc__a'))
  .forEach((el) => { el.dataset.anim = 'up'; });

const io = new IntersectionObserver((entries) => {
  // Les éléments qui entrent ensemble sont décalés dans l'ordre de lecture.
  const seen = entries.filter((e) => e.isIntersecting)
    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
  let i = 0;
  seen.forEach((e) => {
    const el = e.target;
    const d = Math.min(i++, 7) * 70;
    if (el.dataset.anim) el.style.setProperty('--d', d + 'ms');
    el._play?.(d);
    el.classList.add('is-in');
    io.unobserve(el);
  });
}, { threshold: 0.1 }); // pas de marge basse : la dernière ligne du footer doit pouvoir entrer dans la zone observée
$$('.reveal, [data-anim]:not([data-anim="flip"])').forEach((el) => io.observe(el));

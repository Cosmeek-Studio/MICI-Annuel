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
// texte posé sur la couleur d'une équipe : blanc sur une couleur sombre (violet foncé…), encre sinon
function inkOn(hex) {
  const h = hex.replace('#', ''), f = h.length === 3 ? [...h].map((c) => c + c) : h.match(/../g);
  const [r, g, b] = f.map((v) => { const c = parseInt(v, 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2 ? '#fff' : '';
}
function teamHTML(ed, team) {
  const ink = inkOn(team.color), fg = ink ? `;color:${ink}` : '';
  const head = `<span class="pill" style="background:${team.color}${fg}">${esc(team.label)} ${esc(team.tag)}</span>
    <h3>Les intervenants</h3>`;
  if (!team.speakers.length) return `${head}<p class="body">La composition de cette équipe sera bientôt en ligne.</p>`;
  // Une ligne par intervenant : vignette carrée (portrait aux couleurs de l'édition, à défaut initiales), nom, spécialité, ville.
  const thumb = (s) => s.photo
    ? `<img class="speakers__photo" src="${esc(s.photo)}" alt="" width="86" height="86" loading="lazy" decoding="async" />`
    : `<span class="speakers__photo speakers__photo--initials" style="background:${team.color}${fg}" aria-hidden="true">${esc(s.name.replace(/^(Pr|Dr)\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join(''))}</span>`;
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
    <a class="chip chip--lime" href="#archive">VOIR LA RÉTROSPECTIVE <i>↗</i></a>`;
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

/* ---------- Formulaire d'inscription ---------- */
// Envoi à api/subscribe.js (enregistrement dans Sanity + notification). Champ piège « website » et délai de saisie : anti-spam.
// Les champs obligatoires et les formats sont vérifiés ici puis, à nouveau, par l'API.
const form = $('#signupForm');
if (form) {
  const msg = $('#signupMsg'), sendBtn = $('button[type="submit"]', form), el = form.elements;
  const formShown = performance.now();
  const ERRORS = {
    fields: 'Merci de compléter les champs signalés.',
    email: 'Merci de saisir une adresse mail valide.',
    postalCode: 'Le code postal doit compter 5 chiffres.',
    phone: 'Merci de saisir un numéro de téléphone valide.',
    consent: 'Merci de cocher les cases obligatoires.',
    rate: 'Trop d’essais : merci de réessayer dans quelques minutes.',
    default: 'L’inscription n’a pas pu être enregistrée. Merci de réessayer.',
  };
  const clean = (v) => v.replace(/[\s.\-()]/g, '').replace(/^00/, '+');
  const CHECKS = {
    lastName: (v) => !!v.trim(),
    firstName: (v) => !!v.trim(),
    specialty: (v) => !!v,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
    postalCode: (v) => !v.trim() || /^\d{5}$/.test(v.replace(/\s/g, '')),
    phone: (v) => !v.trim() || /^(?:0[1-9]\d{8}|\+[1-9]\d{7,14})$/.test(clean(v)),
  };
  const mark = (name, bad) => { const f = el[name]; if (!f) return; f.classList.toggle('is-error', bad); bad ? f.setAttribute('aria-invalid', 'true') : f.removeAttribute('aria-invalid'); };
  const say = (text, kind = '') => { msg.textContent = text; msg.className = `signup__msg${kind ? ` is-${kind}` : ''}`; };
  /** Champs invalides, dans l'ordre du formulaire */
  const invalid = () => [
    ...Object.keys(CHECKS).filter((k) => el[k] && !CHECKS[k](el[k].value)),
    ...['hcp', 'terms'].filter((k) => el[k] && !el[k].checked),
  ];
  const explain = (bad) => {
    if (bad.some((k) => k !== 'email' && k !== 'postalCode' && k !== 'phone' && k !== 'hcp' && k !== 'terms')) return ERRORS.fields;
    if (bad.includes('email')) return ERRORS.email;
    if (bad.includes('postalCode')) return ERRORS.postalCode;
    if (bad.includes('phone')) return ERRORS.phone;
    return ERRORS.consent;
  };
  // Une erreur signalée disparaît dès que le champ est corrigé
  form.addEventListener('input', (e) => { if (e.target.classList.contains('is-error')) mark(e.target.name, !(CHECKS[e.target.name]?.(e.target.value) ?? e.target.checked)); });
  form.addEventListener('change', (e) => { if (e.target.type === 'checkbox' && e.target.checked) mark(e.target.name, false); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.classList.contains('is-sending')) return;
    const bad = invalid();
    [...Object.keys(CHECKS), 'hcp', 'terms'].forEach((k) => mark(k, bad.includes(k)));
    if (bad.length) { say(explain(bad), 'error'); el[bad[0]].focus(); return; }
    form.classList.add('is-sending'); sendBtn.disabled = true; form.setAttribute('aria-busy', 'true');
    say('Envoi…');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lastName: el.lastName.value, firstName: el.firstName.value, specialty: el.specialty.value, email: el.email.value,
          postalCode: el.postalCode.value, phone: el.phone.value,
          hcp: el.hcp.checked, terms: el.terms.checked, optOut: !!el.optOut?.checked,
          website: el.website.value, t: Math.round(performance.now() - formShown),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(), { code: data.error, fields: data.fields });
      form.reset();
      say(form.dataset.success, 'ok');
    } catch (err) {
      if (err.code === 'fields' && err.fields?.length) {
        err.fields.forEach((k) => mark(k, true));
        say(explain(err.fields), 'error');
      } else say(ERRORS[err.code] || ERRORS.default, 'error');
    } finally {
      form.classList.remove('is-sending'); sendBtn.disabled = false; form.removeAttribute('aria-busy');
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
$$('main h2, main .pill:not(.pill--filter):not(.pill--flip), main .body, main .card h3, main .loc, main a.chip, .signup__form, .signup__notice, .archive__filters, .acc__item, .footer__card, .footer__legal')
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

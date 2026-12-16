// Étiquettes bilingues : l'étiquette s'affiche en coréen, puis se retourne vers l'arrière comme une carte
// pour révéler le français, avec un léger flou de mouvement et un ressort. Les lettres suivent en cascade :
// le coréen descend en s'effaçant, le français monte en place. Au survol, le mouvement repart vers le coréen.
// Réglages validés sur le banc d'essai (design/flip-preview) : carte 180°, 500 ms, rebond 40 %, courbure 20 %,
// flou 1,5 px, délai 150 ms, 15 ms par lettre, déplacement 45 %.
// Balisage attendu (content/render.js) : <span class="pill pill--flip" data-ko="…">Français</span>

const S = { dur: 500, bounce: 0.4, curve: 0.2, blur: 1.5, delay: 150, stagger: 15, lift: 0.45 };
const DUR = S.dur * 1.15; // le ressort a besoin d'un peu de marge pour se poser

// Ressort (amortissement 1 - rebond) échantillonné en courbe linear() : continu, sans à-coup à l'arrivée.
const EASE = (() => {
  if (!CSS.supports('animation-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.34,1.4,.5,1)';
  const z = 1 - S.bounce, w = 2 * Math.PI, wd = w * Math.sqrt(1 - z * z), pts = [];
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * 1.15;
    pts.push(+(1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t))).toFixed(4));
  }
  pts[pts.length - 1] = 1;
  return `linear(${pts.join(', ')})`;
})();

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chars = (t) => Array.from(t).map((c) => `<span class="ch">${esc(c)}</span>`).join('');

/** Monte les deux faces ; renvoie play(délai) pour le retournement vers le français. */
export function prepareFlip(el) {
  const fr = el.textContent.trim(), ko = el.dataset.ko;
  // couleur de l'étiquette reportée sur les faces : l'étiquette elle-même devient transparente
  el.style.setProperty('--pill-bg', getComputedStyle(el).backgroundColor);
  el.classList.add('is-flip');
  el.innerHTML = `<span class="sr-only">${esc(fr)}</span><span class="pill__drum" aria-hidden="true">`
    + `<span class="pill__face pill__face--ko" lang="ko"><i>${chars(ko)}</i><b></b></span>`
    + `<span class="pill__face pill__face--fr"><i>${chars(fr)}</i><b></b></span></span>`;
  const L = {
    drum: el.querySelector('.pill__drum'), ko: el.querySelector('.pill__face--ko'), fr: el.querySelector('.pill__face--fr'),
    anims: [],
  };
  L.koCh = [...L.ko.querySelectorAll('.ch')]; L.frCh = [...L.fr.querySelectorAll('.ch')];
  const width = (face) => face.firstChild.offsetWidth + 'px';
  const fit = () => {
    el.style.width = width(L.ko);
    // zone de survol fixe, à la largeur de la face la plus longue : sinon, curseur posé au bout de l'étiquette,
    // le passage à la face plus courte le laisse dehors, le retour l'y remet, et l'étiquette tourne en boucle
    el.style.setProperty('--pill-hit', Math.max(L.ko.firstChild.offsetWidth, L.fr.firstChild.offsetWidth) + 'px');
    el.style.perspective = (el.offsetHeight * (14 - S.curve * 12)).toFixed(1) + 'px'; // perspective longue : carte peu déformée
  };
  fit();
  let shown = false;
  document.fonts?.ready.then(() => { if (!shown) fit(); }); // largeur reprise sur les polices définitives

  function roll(side, delay = 0) {
    // Animation interrompue (survol rapide, ou curseur immobile pendant le défilement) : tambour, largeur et ombres
    // repartent de leur position en cours. Le flou et les lettres ne sont jamais figés en style : un flou ou une
    // lettre à demi effacée resterait affiché une fois la nouvelle animation terminée (texte flou ou disparu).
    L.anims.forEach((a, i) => {
      if (i < 4) try { a.commitStyles(); } catch { /* élément masqué */ }
      a.cancel();
    });
    const toFr = side === 'fr', o = { duration: DUR, delay, easing: EASE, fill: 'forwards' };
    const out = toFr ? L.koCh : L.frCh, inc = toFr ? L.frCh : L.koCh, y = S.lift + 'em';
    const step = (n) => Math.min(S.stagger, (S.dur * 0.5) / Math.max(1, n)), d = S.dur * 0.5;
    L.anims = [
      L.drum.animate([{ transform: `rotateX(${toFr ? 180 : 0}deg)` }], o),
      el.animate([{ width: width(toFr ? L.fr : L.ko) }], o),
      L.ko.lastChild.animate([{ opacity: toFr ? 0.35 : 0 }], o),
      L.fr.lastChild.animate([{ opacity: toFr ? 0 : 0.35 }], o),
      ...[L.ko, L.fr].map((f) => f.animate(
        [{ filter: 'blur(0px)' }, { filter: `blur(${S.blur}px)`, offset: 0.35 }, { filter: 'blur(0px)' }],
        { duration: S.dur * 0.55, delay, easing: 'ease-out' })),
      // le texte qui part descend en s'effaçant, celui qui arrive monte en place, lettre après lettre
      ...out.map((c, i) => c.animate(
        [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: `translateY(${y})` }],
        { duration: d, delay: delay + i * step(out.length), easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' })),
      ...inc.map((c, i) => c.animate(
        [{ opacity: 0, transform: `translateY(${y})` }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: d * 1.2, delay: delay + S.dur * 0.22 + i * step(inc.length), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' })),
    ];
    // lettres posées : on libère leurs animations pour un texte net (la face cachée l'est par son revers)
    const chs = L.anims.slice(6);
    Promise.all(chs.map((a) => a.finished)).then(() => chs.forEach((a) => a.cancel()), () => {});
  }

  // au survol (souris seulement), l'étiquette repasse au coréen le temps du survol
  el.addEventListener('pointerenter', (e) => { if (shown && e.pointerType === 'mouse') roll('ko'); });
  el.addEventListener('pointerleave', (e) => { if (shown && e.pointerType === 'mouse') roll('fr'); });
  return (d = 0) => { shown = true; roll('fr', d + S.delay); };
}

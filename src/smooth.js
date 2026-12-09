// Défilement doux (Lenis), réglé léger : la molette glisse un peu, sans effet de « flottement ».
// Désactivé si l'utilisateur préfère réduire les animations ; le tactile garde le défilement natif.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { onFrame } from './ticker.js';

export const lenis = matchMedia('(prefers-reduced-motion: reduce)').matches
  ? null
  : new Lenis({ lerp: 0.12 }); // lerp : 0,1 = défaut Lenis ; plus haut = plus direct

// Lenis tourne sur la boucle partagée, et seulement pendant un défilement : il se réveille
// à la molette, au clavier ou au toucher, puis se rendort une fois la position atteinte.
let awake = false;
function wake() {
  if (!lenis || awake) return;
  awake = true;
  lenis.time = 0; // sinon Lenis compte tout le temps de veille comme une seule image et saute à l'arrivée
  onFrame((t) => { lenis.raf(t); if (lenis.isScrolling) return true; awake = false; return false; });
}
if (lenis) {
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, wake, { passive: true, capture: true });
  const scrollTo = lenis.scrollTo.bind(lenis);
  lenis.scrollTo = (...args) => { scrollTo(...args); wake(); };
}

// La hauteur de page bouge après le premier rendu (polices, images) : on la remesure une fois tout chargé.
if (lenis) addEventListener('load', () => lenis.resize());

// Liens internes (#ancre) : animés par Lenis, en respectant scroll-margin / scroll-padding.
// Le saut natif est bloqué pour ne pas contrarier l'animation ; l'URL garde l'ancre.
if (lenis) {
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = a.hash.length > 1 && document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    lenis.resize(); // hauteur de page à jour (polices, images, galerie filtrée) avant de viser la cible
    lenis.scrollTo(target);
    history.pushState(null, '', a.hash);
  });
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0);
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

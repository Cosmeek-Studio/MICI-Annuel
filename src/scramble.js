// Titres « tableau des départs » : le titre s'affiche d'abord en coréen (champ « Titre en coréen » du Studio,
// attribut data-ko). Quand il entre à l'écran, les caractères coréens se mettent à défiler, puis le français
// se pose lettre à lettre, de gauche à droite.
// Les lettres françaises restent dans le flux (invisibles) : la mise en page ne bouge pas pendant l'effet,
// et le balisage d'origine est remis en place à la fin.
// Sans traduction saisie, chaque lettre affiche une syllabe coréenne au hasard.

// Syllabes de défilement quand le titre n'a pas de traduction
import { onFrame } from './ticker.js';

const POOL = [...'가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후기니디리미비시이지치키티피히'
  + '한국서울대학교의사환자약병원생명과학연구셀트리온챌린지염증장건강치료함께우리모두새길빛힘꿈'];
const SCRAMBLE = /[\p{L}\p{N}]/u;
const HANGUL = /[가-힣]/u;

const TICK = 55;     // ms entre deux changements de caractère
const FLIP = 380;    // ms pendant lesquels le coréen se met à défiler, de gauche à droite
const SWAP = 520;    // ms : le coréen laisse place aux cases du français (en plein défilement)
const LEAD = 160;    // ms de défilement des cases françaises avant que la première lettre se pose
const MAX = 1000;    // durée maximale de la pose du français, quelle que soit la longueur du titre

/** Découpe les lettres des nœuds texte de `root` en cases <span> ; renvoie les cases. */
function split(root, make) {
  const cells = [];
  const walk = (node) => {
    [...node.childNodes].forEach((ch) => {
      if (ch.nodeType === 1) { walk(ch); return; }
      if (ch.nodeType !== 3 || !ch.textContent.trim()) return;
      const frag = document.createDocumentFragment();
      let run = '';
      const flush = () => { if (run) { frag.append(run); run = ''; } };
      for (const c of ch.textContent) {
        if (!SCRAMBLE.test(c)) { run += c; continue; }
        flush();
        const cell = make(c);
        frag.append(cell.el);
        cells.push(cell);
      }
      flush();
      ch.replaceWith(frag);
    });
  };
  walk(root);
  return cells;
}

/** Prépare un titre ; renvoie `play(delay)`, à appeler quand il entre à l'écran. */
export function prepareScramble(el) {
  const original = el.innerHTML;
  const ko = el.dataset.ko?.trim();
  const own = ko ? [...ko].filter((c) => HANGUL.test(c)) : [];
  const pool = own.length >= 4 ? own : POOL; // le défilement reprend les caractères de la traduction
  const pick = () => pool[(Math.random() * pool.length) | 0];

  // cases françaises : la lettre reste dans le flux, invisible ; un caractère coréen défile par-dessus
  const fr = split(el, (c) => {
    const cell = document.createElement('span'), k = document.createElement('span');
    cell.className = 'sc is-k';
    k.className = 'sc__k';
    k.setAttribute('aria-hidden', 'true');
    k.textContent = pick();
    cell.append(c, k);
    return { el: cell, k };
  });

  // calque coréen lisible, posé sur le titre (les cases françaises restent vides en attendant)
  let layer = null, kr = [];
  if (ko) {
    layer = document.createElement('span');
    layer.className = 'sc-ko';
    layer.lang = 'ko';
    layer.setAttribute('aria-hidden', 'true');
    ko.split(/\s*\n\s*/).forEach((line, i) => { if (i) layer.append(document.createElement('br'), ' '); layer.append(line); });
    kr = split(layer, (c) => { const s = document.createElement('span'); s.textContent = c; return { el: s, c }; });
    el.classList.add('is-ko');
    el.append(layer);
  }
  el.classList.add('is-scramble');

  let started = false;
  return function play(delay = 0) {
    if (started) return; started = true;
    const swap = layer ? delay + SWAP : delay;           // début du défilement des cases françaises
    const step = Math.min(32, (MAX - LEAD) / Math.max(1, fr.length));
    // instant où chaque lettre française se pose, légèrement désordonné pour l'effet « palettes »
    const at = fr.map((_, i) => swap + LEAD + i * step + Math.random() * 90);
    // instant où chaque caractère coréen se met à défiler
    const flipAt = kr.map((_, i) => delay + (i / Math.max(1, kr.length - 1)) * FLIP * (0.8 + Math.random() * 0.4));
    const lastFr = fr.map(() => 0), lastKr = kr.map(() => 0);
    let t0 = 0, left = fr.length;
    const frame = (now) => {
      if (!t0) t0 = now;
      const t = now - t0;
      if (layer) {
        if (t >= swap) { layer.remove(); layer = null; el.classList.remove('is-ko'); }
        else kr.forEach((c, i) => { if (t >= flipAt[i] && t - lastKr[i] >= TICK) { c.el.textContent = pick(); lastKr[i] = t; } });
      }
      if (!layer) {
        fr.forEach((c, i) => {
          if (!c.k) return;
          if (t >= at[i]) { c.el.classList.remove('is-k'); c.k.remove(); c.k = null; left--; return; }
          if (t >= swap && t - lastFr[i] >= TICK) { c.k.textContent = pick(); lastFr[i] = t; }
        });
      }
      if (left > 0) return true;
      el.innerHTML = original; el.classList.remove('is-scramble');
      return false;
    };
    onFrame(frame);
  };
}

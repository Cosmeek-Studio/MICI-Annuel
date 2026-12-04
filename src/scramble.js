// Titres « tableau des départs » : chaque lettre affiche d'abord une syllabe coréenne, les syllabes
// défilent quand le titre entre à l'écran, puis le texte français se pose de gauche à droite.
// La lettre française reste dans le flux (invisible) : la mise en page ne bouge pas pendant l'effet,
// et le balisage d'origine est remis en place à la fin.

// Syllabes courantes (dont 셀트리온 « Celltrion », 챌린지 « challenge ») : plus lisibles qu'un tirage dans tout le bloc Hangeul.
const POOL = [...'가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후기니디리미비시이지치키티피히'
  + '한국서울대학교의사환자약병원생명과학연구셀트리온챌린지미치염증장건강치료함께우리모두새길빛힘꿈'];
const pick = () => POOL[(Math.random() * POOL.length) | 0];
const SCRAMBLE = /[\p{L}\p{N}]/u;

const TICK = 55;     // ms entre deux changements de syllabe
const STEP = 32;     // ms entre deux lettres qui se posent
const LEAD = 260;    // ms de défilement avant la première lettre
const MAX = 1100;    // durée maximale de la vague, quelle que soit la longueur du titre

/** Prépare un titre : lettres remplacées par des syllabes coréennes, en attente de `play()`. */
export function prepareScramble(el) {
  const original = el.innerHTML;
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
        const cell = document.createElement('span'), k = document.createElement('span');
        cell.className = 'sc is-k';
        k.className = 'sc__k';
        k.setAttribute('aria-hidden', 'true');
        k.textContent = pick();
        cell.append(c, k);
        frag.append(cell);
        cells.push({ cell, k });
      }
      flush();
      ch.replaceWith(frag);
    });
  };
  walk(el);
  el.classList.add('is-scramble');

  let started = false;
  return function play(delay = 0) {
    if (started) return; started = true;
    const n = cells.length, step = Math.min(STEP, (MAX - LEAD) / Math.max(1, n));
    // instant où chaque lettre se pose, légèrement désordonné pour l'effet « palettes »
    const at = cells.map((_, i) => delay + LEAD + i * step + Math.random() * 90);
    const last = cells.map(() => 0);
    let t0 = 0, left = n;
    const frame = (now) => {
      if (!t0) t0 = now;
      const t = now - t0;
      cells.forEach((c, i) => {
        if (!c.k) return;
        if (t >= at[i]) { c.cell.classList.remove('is-k'); c.k.remove(); c.k = null; left--; return; }
        if (t >= delay && t - last[i] >= TICK) { c.k.textContent = pick(); last[i] = t; }
      });
      if (left > 0) requestAnimationFrame(frame);
      else { el.innerHTML = original; el.classList.remove('is-scramble'); }
    };
    requestAnimationFrame(frame);
  };
}

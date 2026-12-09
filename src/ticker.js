// Une seule boucle requestAnimationFrame pour tout le site (défilement Lenis, plateau 3D, titres animés).
// Chaque abonné renvoie false quand il n'a plus rien à animer ; sans abonné, la boucle s'arrête
// et ne coûte plus rien jusqu'au prochain onFrame().

const subs = new Set();
let id = 0;

function loop(now) {
  id = 0;
  for (const fn of [...subs]) {
    // un abonné en erreur est retiré, sans arrêter les autres
    let keep = false;
    try { keep = fn(now) !== false; } catch (err) { console.error(err); }
    if (!keep) subs.delete(fn);
  }
  if (subs.size) id = requestAnimationFrame(loop);
}

/** Abonne fn à la boucle ; renvoie une fonction de désabonnement. */
export function onFrame(fn) {
  subs.add(fn);
  if (!id) id = requestAnimationFrame(loop);
  return () => subs.delete(fn);
}

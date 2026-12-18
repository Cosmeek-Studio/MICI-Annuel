// Compte à rebours de la section « Édition à venir » : partagé par le build (content/render.js) et la page (src/main.js),
// pour que le chiffre écrit au build soit remis à jour chaque jour sans republier le site.

/** Jours calendaires restants avant une date AAAA-MM-JJ, à l'heure de Paris (négatif une fois la date passée). */
export function daysUntil(iso, now = new Date()) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const [ty, tm, td] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now).split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 864e5);
}

/** « J-179 » ; « J-0 » le jour même et après. */
export const countdownText = (n) => `J-${Math.max(0, n)}`;

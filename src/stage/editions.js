/* Données par édition (thème, équipes, intervenants, résumé, best-of, décor et visuels du plateau).
   Elles viennent de Sanity : content/render.js les écrit au build dans <script id="stage-data"> d'index.html.
   Forme : { current, editions: { [année]: { year, theme, lectern[], date, time, teamA, teamB, teamC?, teaser, summary,
   debates[{ q, a }], set: 'classic' | 'printed' | 'studio', leds: { right: 'A' | 'B' }, art: { wall, tvA, … } } } }
   teamC (troisième équipe ou modération, tous décors) n'existe que si elle a des intervenants : elle prend le pupitre central. */

const el = typeof document !== 'undefined' && document.getElementById('stage-data');
const data = el ? JSON.parse(el.textContent) : { editions: {}, current: 0 };

export const EDITIONS = data.editions;
export const DEFAULT_EDITION = data.current;

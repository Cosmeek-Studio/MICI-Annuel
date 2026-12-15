import {at, defineMigration, set, unset} from 'sanity/migrate'

// Section « Édition à venir » : remplace l'annonce de l'édition 2026 par le teaser 2027
// (Figma « P3 · Teaser 2027 — Compte à rebours »). Écrase les champs de la section (c'est le but) ;
// l'étiquette en coréen, que cette section n'affiche plus, est retirée.
// À lancer une fois, après avoir mis en ligne le site et déployé le Studio :
//   npx sanity migration run cover-2027            (essai à blanc : affiche les changements)
//   npx sanity migration run cover-2027 --no-dry-run
const info = (key: string, label: string, value: string, marker: string) => ({_key: key, _type: 'coverInfo', label, value, marker})

export default defineMigration({
  title: 'Édition à venir : teaser 2027',
  documentTypes: ['home'],
  filter: '_id == "home"',
  migrate: {
    document() {
      return [
        at('cover.pill', set('Édition 2027')),
        at('cover.pillKo', unset()),
        at('cover.title', set('Rendez-vous\nsur la ligne\nde départ.')),
        at('cover.text', set('9 experts des MICI, 4 duels, une audience de professionnels de santé connectée partout en France. Inscrivez-vous pour prendre le départ avec nous.')),
        at('cover.cta', set({_type: 'cta', label: 'Je m’inscris', kind: 'section', section: 'inscription'})),
        at('cover.date', set('2027-06-30')),
        at('cover.countdownLabel', set('Jours avant le départ')),
        at('cover.matchLabel', set('Au départ')),
        at('cover.teamA', set('Équipe verte grimpeur')),
        at('cover.versus', set('v.s.')),
        at('cover.teamB', set('Équipe rouge sprinteur')),
        at('cover.infos', set([
          info('lieu', 'Lieu', 'En ligne', 'grey'),
          info('date', 'Date', '30.06.2027', 'yellow'),
          info('horaires', 'Horaires', '19h30 – 21h00', 'red'),
        ])),
      ]
    },
  },
})

import {defineField} from 'sanity'

export const PARAGRAPHS = 'Une ligne vide sépare deux paragraphes.'
export const LINEBREAKS = 'Un retour à la ligne est conservé sur grand écran.'

/** En-tête de section : étiquette + titre (+ texte d'introduction facultatif) */
export const heading = (opts: {lede?: boolean} = {}) => [
  defineField({name: 'pill', title: 'Étiquette', type: 'string'}),
  defineField({name: 'title', title: 'Titre', type: 'text', rows: 2, description: LINEBREAKS}),
  defineField({
    name: 'titleKo',
    title: 'Titre en coréen',
    type: 'text',
    rows: 2,
    description: 'Traduction du titre, affichée un instant avant le français (effet d’apparition). Laissé vide : caractères coréens au hasard.',
  }),
  ...(opts.lede ? [defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS})] : []),
]

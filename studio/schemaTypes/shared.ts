import {defineField} from 'sanity'

export const PARAGRAPHS = 'Une ligne vide sépare deux paragraphes.'
export const LINEBREAKS = 'Un retour à la ligne est conservé sur grand écran.'

/** En-tête de section : étiquette + titre (+ texte d'introduction facultatif) */
export const heading = (opts: {lede?: boolean} = {}) => [
  defineField({name: 'pill', title: 'Étiquette', type: 'string'}),
  defineField({name: 'title', title: 'Titre', type: 'text', rows: 2, description: LINEBREAKS}),
  ...(opts.lede ? [defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS})] : []),
]

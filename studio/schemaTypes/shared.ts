import {defineField} from 'sanity'

export const PARAGRAPHS = 'Une ligne vide sépare deux paragraphes.'
export const LINEBREAKS = 'Un retour à la ligne est conservé sur grand écran.'

/** Traduction coréenne d'une étiquette : affichée d'abord, puis l'étiquette se retourne vers le français. */
export const koLabel = (name = 'pillKo') =>
  defineField({
    name,
    title: 'Étiquette en coréen',
    type: 'string',
    description: 'Affichée d’abord ; l’étiquette se retourne pour révéler le français quand elle apparaît à l’écran. Laissé vide : étiquette fixe, en français.',
    validation: (rule) => rule.max(40),
  })

/** En-tête de section : étiquette + titre (+ texte d'introduction facultatif) */
export const heading = (opts: {lede?: boolean} = {}) => [
  defineField({name: 'pill', title: 'Étiquette', type: 'string', validation: (rule) => rule.max(40).warning('40 caractères maximum conseillés')}),
  koLabel(),
  defineField({
    name: 'title', title: 'Titre', type: 'text', rows: 2, description: LINEBREAKS,
    validation: (rule) => [rule.required(), rule.max(90).warning('90 caractères maximum conseillés')],
  }),
  ...(opts.lede
    ? [defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS, validation: (rule) => rule.max(500).warning('500 caractères maximum conseillés')})]
    : []),
]

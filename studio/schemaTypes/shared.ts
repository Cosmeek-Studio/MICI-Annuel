import {defineArrayMember, defineField} from 'sanity'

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
type Check = (value: unknown, ctx: {parent?: unknown}) => true | string
/** `requiredIf` : titre obligatoire seulement sous condition (section facultative) au lieu de toujours. */
export const heading = (opts: {lede?: boolean; requiredIf?: Check} = {}) => [
  defineField({name: 'pill', title: 'Étiquette', type: 'string', validation: (rule) => rule.max(40).warning('40 caractères maximum conseillés')}),
  koLabel(),
  defineField({
    name: 'title', title: 'Titre', type: 'text', rows: 2, description: LINEBREAKS,
    validation: (rule) => [
      opts.requiredIf ? rule.custom(opts.requiredIf) : rule.required(),
      rule.max(90).warning('90 caractères maximum conseillés'),
    ],
  }),
  ...(opts.lede
    ? [defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS, validation: (rule) => rule.max(500).warning('500 caractères maximum conseillés')})]
    : []),
]

/** Texte enrichi court : paragraphes, gras et liens (cible du bouton, résolue par linkHref). Ni titres ni listes. */
export const richText = (opts: {name: string; title: string; description?: string; max?: number; required?: boolean}) =>
  defineField({
    name: opts.name,
    title: opts.title,
    description: opts.description,
    type: 'array',
    of: [defineArrayMember({
      type: 'block',
      styles: [{title: 'Paragraphe', value: 'normal'}],
      lists: [],
      marks: {
        decorators: [{title: 'Gras', value: 'strong'}],
        annotations: [defineArrayMember({type: 'linkMark'})],
      },
    })],
    validation: (rule) => rule.custom((blocks: {children?: {text?: string}[]}[] | undefined) => {
      const text = (blocks || []).flatMap((b) => b.children || []).map((c) => c.text || '').join('')
      if (opts.required && !text.trim()) return 'Obligatoire'
      if (opts.max && text.length > opts.max) return `${opts.max} caractères au plus (actuellement ${text.length})`
      return true
    }),
  })

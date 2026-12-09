import {defineArrayMember, defineField, defineType} from 'sanity'
import {UserIcon} from '@sanity/icons/User'

export const speaker = defineType({
  name: 'speaker',
  title: 'Intervenant',
  type: 'document',
  icon: UserIcon,
  fields: [
    defineField({name: 'name', title: 'Nom', type: 'string', description: 'Ex. « Pr. Vuitton »', validation: (rule) => rule.required()}),
    defineField({name: 'role', title: 'Spécialité', type: 'string', initialValue: 'Gastro-entérologue', validation: (rule) => rule.required().max(40)}),
    defineField({name: 'city', title: 'Ville', type: 'string', validation: (rule) => rule.max(40)}),
    defineField({
      name: 'portrait',
      title: 'Portrait par défaut',
      type: 'figure',
      description: 'Placez le point focal sur le visage : le portrait est recadré en carré et en vertical. Utilisé dans la galerie, et pour toute édition sans portrait dédié ci-dessous.',
    }),
    defineField({
      name: 'portraits',
      title: 'Portraits par édition',
      type: 'array',
      description: 'Le portrait change à chaque édition pour suivre sa direction artistique (fond, traitement). Affiché en vignette carrée dans le panneau « Les intervenants » de l’édition choisie.',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'editionPortrait',
          title: 'Portrait d’une édition',
          fields: [
            defineField({name: 'edition', title: 'Édition', type: 'reference', to: [{type: 'edition'}], validation: (rule) => rule.required()}),
            defineField({name: 'image', title: 'Portrait', type: 'figure', description: 'Visuel carré de préférence, déjà mis aux couleurs de l’édition.', validation: (rule) => rule.required()}),
          ],
          preview: {
            select: {year: 'edition.year', theme: 'edition.theme', media: 'image'},
            prepare: ({year, theme, media}) => ({title: year ? `Édition ${year}` : 'Édition à choisir', subtitle: theme, media}),
          },
        }),
      ],
      validation: (rule) =>
        rule.custom((items?: {edition?: {_ref?: string}}[]) => {
          const refs = (items || []).map((i) => i.edition?._ref).filter(Boolean)
          return new Set(refs).size === refs.length || 'Une seule image par édition'
        }),
    }),
  ],
  orderings: [{title: 'Nom', name: 'name', by: [{field: 'name', direction: 'asc'}]}],
  preview: {select: {title: 'name', subtitle: 'city', media: 'portrait'}},
})

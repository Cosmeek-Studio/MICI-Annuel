import {defineField, defineType} from 'sanity'
import {UserIcon} from '@sanity/icons/User'

export const speaker = defineType({
  name: 'speaker',
  title: 'Intervenant',
  type: 'document',
  icon: UserIcon,
  fields: [
    defineField({name: 'name', title: 'Nom', type: 'string', description: 'Ex. « Pr. Vuitton »', validation: (rule) => rule.required()}),
    defineField({name: 'role', title: 'Spécialité', type: 'string', initialValue: 'Gastro-entérologue'}),
    defineField({name: 'city', title: 'Ville', type: 'string'}),
    defineField({name: 'portrait', type: 'figure', description: 'Placez le point focal sur le visage : le portrait est recadré en carré et en vertical.'}),
  ],
  orderings: [{title: 'Nom', name: 'name', by: [{field: 'name', direction: 'asc'}]}],
  preview: {select: {title: 'name', subtitle: 'city', media: 'portrait'}},
})

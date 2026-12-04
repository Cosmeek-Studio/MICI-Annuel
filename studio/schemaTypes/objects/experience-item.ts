import {defineField, defineType} from 'sanity'
import {BlockElementIcon} from '@sanity/icons/BlockElement'

export const experienceItem = defineType({
  name: 'experienceItem',
  title: 'Temps fort',
  type: 'object',
  icon: BlockElementIcon,
  fields: [
    defineField({name: 'image', type: 'figure'}),
    defineField({name: 'label', title: 'Étiquette', type: 'string'}),
    defineField({name: 'text', title: 'Texte', type: 'text', rows: 3}),
  ],
  preview: {select: {title: 'label', subtitle: 'text', media: 'image'}},
})

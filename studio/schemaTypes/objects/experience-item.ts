import {defineField, defineType} from 'sanity'
import {BlockElementIcon} from '@sanity/icons/BlockElement'
import {koLabel} from '../shared'

export const experienceItem = defineType({
  name: 'experienceItem',
  title: 'Temps fort',
  type: 'object',
  icon: BlockElementIcon,
  fields: [
    defineField({name: 'image', type: 'figure', validation: (rule) => rule.required()}),
    defineField({name: 'label', title: 'Étiquette', type: 'string', validation: (rule) => rule.required().max(40)}),
    koLabel('labelKo'),
    defineField({name: 'text', title: 'Texte', type: 'text', rows: 3, validation: (rule) => rule.required().max(200).warning('200 caractères maximum conseillés')}),
  ],
  preview: {select: {title: 'label', subtitle: 'text', media: 'image'}},
})

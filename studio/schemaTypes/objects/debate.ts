import {defineField, defineType} from 'sanity'
import {CommentIcon} from '@sanity/icons/Comment'

export const debate = defineType({
  name: 'debate',
  title: 'Débat',
  type: 'object',
  icon: CommentIcon,
  fields: [
    defineField({name: 'question', type: 'string', validation: (rule) => [rule.required(), rule.max(160).warning('160 caractères maximum conseillés')]}),
    defineField({name: 'conclusion', title: 'Ce que la soirée en a retenu', type: 'text', rows: 3, validation: (rule) => rule.max(400).warning('400 caractères maximum conseillés')}),
  ],
  preview: {select: {title: 'question', subtitle: 'conclusion'}},
})

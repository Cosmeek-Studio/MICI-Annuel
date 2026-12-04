import {defineField, defineType} from 'sanity'
import {CommentIcon} from '@sanity/icons/Comment'

export const debate = defineType({
  name: 'debate',
  title: 'Débat',
  type: 'object',
  icon: CommentIcon,
  fields: [
    defineField({name: 'question', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'conclusion', title: 'Ce que la soirée en a retenu', type: 'text', rows: 3}),
  ],
  preview: {select: {title: 'question', subtitle: 'conclusion'}},
})

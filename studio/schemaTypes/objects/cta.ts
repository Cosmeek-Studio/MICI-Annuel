import {defineField, defineType} from 'sanity'
import {LinkIcon} from '@sanity/icons/Link'

export const cta = defineType({
  name: 'cta',
  title: 'Bouton',
  type: 'object',
  icon: LinkIcon,
  fields: [
    defineField({name: 'label', title: 'Libellé', type: 'string'}),
    defineField({
      name: 'href',
      title: 'Lien',
      type: 'string',
      description: 'Ancre de la page (#inscription, #faq, #archive, #stage…) ou adresse complète (https://…).',
      validation: (rule) =>
        rule.custom((v) => !v || /^(#|https?:\/\/|mailto:|\/)/.test(v) || 'Commencer par #, /, https:// ou mailto:'),
    }),
  ],
  options: {collapsible: false},
})

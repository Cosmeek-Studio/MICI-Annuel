import {defineField, defineType} from 'sanity'
import {CogIcon} from '@sanity/icons/Cog'

export const settings = defineType({
  name: 'settings',
  title: 'Réglages du site',
  type: 'document',
  icon: CogIcon,
  groups: [
    {name: 'ticker', title: 'Bandeau', default: true},
    {name: 'seo', title: 'Référencement'},
    {name: 'footer', title: 'Pied de page'},
  ],
  fields: [
    defineField({
      name: 'ticker',
      title: 'Bandeau d’annonce',
      type: 'object',
      group: 'ticker',
      fields: [
        defineField({name: 'enabled', title: 'Afficher le bandeau', type: 'boolean', initialValue: true}),
        defineField({name: 'lead', title: 'Début (mis en avant)', type: 'string'}),
        defineField({name: 'dim', title: 'Milieu (atténué)', type: 'string'}),
        defineField({name: 'tail', title: 'Fin', type: 'string'}),
        defineField({name: 'cta', title: 'Lien', type: 'cta'}),
      ],
    }),
    defineField({name: 'title', title: 'Titre de la page', type: 'string', group: 'seo'}),
    defineField({name: 'description', type: 'text', rows: 3, group: 'seo', validation: (rule) => rule.max(170).warning('170 caractères maximum conseillés')}),
    defineField({name: 'shareImage', title: 'Image de partage', type: 'image', group: 'seo', description: '1200 × 630'}),
    defineField({name: 'company', title: 'Société', type: 'string', group: 'footer'}),
    defineField({name: 'address', title: 'Adresse', type: 'string', group: 'footer'}),
    defineField({name: 'phone', title: 'Téléphone', type: 'string', group: 'footer'}),
    defineField({name: 'facebook', type: 'url', group: 'footer'}),
    defineField({name: 'linkedin', title: 'LinkedIn', type: 'url', group: 'footer'}),
    defineField({name: 'legalCode', title: 'Code de validation', type: 'string', group: 'footer', description: 'Ex. FR--25-00009'}),
  ],
  preview: {prepare: () => ({title: 'Réglages du site'})},
})

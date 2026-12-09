import {defineArrayMember, defineField, defineType} from 'sanity'
import {UsersIcon} from '@sanity/icons/Users'

export const team = defineType({
  name: 'team',
  title: 'Équipe',
  type: 'object',
  icon: UsersIcon,
  fields: [
    defineField({name: 'label', title: 'Nom de l’équipe', type: 'string', description: 'Ex. « Équipe », « Tradition »', initialValue: 'Équipe', validation: (rule) => rule.required().max(24)}),
    defineField({name: 'tag', title: 'Numéro / mot-dièse', type: 'string', description: 'Ex. « #1.1 » (facultatif)', validation: (rule) => rule.max(12)}),
    defineField({
      name: 'color',
      title: 'Couleur',
      type: 'string',
      description: 'Couleur hexadécimale des écrans et des LED de l’équipe, ex. #4fb9ea',
      validation: (rule) => rule.required().regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i, {name: 'couleur hexadécimale'}),
    }),
    defineField({
      name: 'speakers',
      title: 'Intervenants',
      type: 'array',
      of: [defineArrayMember({type: 'reference', to: [{type: 'speaker'}]})],
      validation: (rule) => rule.max(4).unique(),
      description: 'Le panneau affiche le portrait de l’intervenant pour cette édition (fiche intervenant → « Portraits par édition »), à défaut son portrait par défaut, sinon ses initiales.',
    }),
  ],
})

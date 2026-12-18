import {defineArrayMember, defineField, defineType} from 'sanity'
import {BellIcon} from '@sanity/icons/Bell'

// Réglages du formulaire d'inscription. Document unique « private.formSettings » : privé,
// pour que les adresses des destinataires ne soient pas lisibles publiquement (le dataset est public).
export const formSettings = defineType({
  name: 'formSettings',
  title: 'Formulaire d’inscription',
  type: 'document',
  icon: BellIcon,
  fields: [
    defineField({
      name: 'notifyEmails',
      title: 'Prévenir à chaque inscription',
      type: 'array',
      of: [defineArrayMember({type: 'string', validation: (rule) => rule.email().error('Adresse e-mail invalide')})],
      description: 'Ces adresses reçoivent un e-mail à chaque nouvelle inscription, à la liste d’envoi comme à une édition. Laisser vide pour ne prévenir personne.',
      validation: (rule) => rule.unique(),
    }),
  ],
  preview: {prepare: () => ({title: 'Formulaire d’inscription'})},
})

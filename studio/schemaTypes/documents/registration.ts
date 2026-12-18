import {defineArrayMember, defineField, defineType} from 'sanity'
import {UsersIcon} from '@sanity/icons/Users'

// Inscription à une édition, créée par le site (api/register.js) depuis le formulaire « Inscription à l'édition ».
// Champs en lecture seule ; seule la suppression reste possible dans le Studio (demande d'effacement).
// Identifiant « reservation.<uuid> » : document privé, invisible pour les lectures publiques du dataset.
const ro = (name: string, title: string, type = 'string') => defineField({name, title, type, readOnly: true})

export const registration = defineType({
  name: 'registration',
  title: 'Inscription à une édition',
  type: 'document',
  icon: UsersIcon,
  fields: [
    ro('event', 'Édition'),
    ro('lastName', 'Nom'),
    ro('firstName', 'Prénom'),
    ro('specialty', 'Spécialité'),
    ro('email', 'Adresse e-mail'),
    ro('postalCode', 'Code postal'),
    ro('phone', 'Téléphone (rappel par SMS)'),
    defineField({
      name: 'consents',
      title: 'Cases cochées ou non, telles qu’affichées lors de l’inscription',
      type: 'array',
      readOnly: true,
      of: [defineArrayMember({
        type: 'object',
        name: 'consent',
        fields: [
          defineField({name: 'text', title: 'Texte', type: 'text'}),
          defineField({name: 'checked', title: 'Cochée', type: 'boolean'}),
        ],
        preview: {
          select: {title: 'text', checked: 'checked'},
          prepare: ({title, checked}) => ({title, subtitle: checked ? '☑ Cochée' : '☐ Non cochée'}),
        },
      })],
    }),
    ro('registeredAt', 'Date d’inscription', 'datetime'),
  ],
  orderings: [{title: 'Plus récentes', name: 'recent', by: [{field: 'registeredAt', direction: 'desc'}]}],
  preview: {
    select: {lastName: 'lastName', firstName: 'firstName', event: 'event', specialty: 'specialty', date: 'registeredAt'},
    prepare: ({lastName, firstName, event, specialty, date}) => ({
      title: [lastName?.toUpperCase(), firstName].filter(Boolean).join(' '),
      subtitle: [event, specialty, date && new Date(date).toLocaleDateString('fr-FR', {dateStyle: 'medium'})].filter(Boolean).join(' · '),
    }),
  },
})

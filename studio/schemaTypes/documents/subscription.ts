import {defineField, defineType} from 'sanity'
import {EnvelopeIcon} from '@sanity/icons/Envelope'

// Inscription à la liste d'envoi, créée par le site (api/subscribe.js). Champs en lecture seule ;
// seule la suppression reste possible dans le Studio (demande d'effacement).
// Identifiant « inscription.<uuid> » : document privé, invisible pour les lectures publiques du dataset.
export const subscription = defineType({
  name: 'subscription',
  title: 'Inscription',
  type: 'document',
  icon: EnvelopeIcon,
  fields: [
    defineField({name: 'email', title: 'Adresse e-mail', type: 'string', readOnly: true}),
    defineField({name: 'subscribedAt', title: 'Date d’inscription', type: 'datetime', readOnly: true}),
    defineField({name: 'source', title: 'Origine', type: 'string', readOnly: true}),
  ],
  orderings: [{title: 'Plus récentes', name: 'recent', by: [{field: 'subscribedAt', direction: 'desc'}]}],
  preview: {
    select: {title: 'email', date: 'subscribedAt'},
    prepare: ({title, date}) => ({title, subtitle: date ? new Date(date).toLocaleString('fr-FR', {dateStyle: 'long', timeStyle: 'short'}) : ''}),
  },
})

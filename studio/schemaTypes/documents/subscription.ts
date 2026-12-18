import {defineField, defineType} from 'sanity'
import {EnvelopeIcon} from '@sanity/icons/Envelope'

// Inscription à l'édition, créée par le site (api/subscribe.js, formulaire « Inscription »). Champs en lecture seule ;
// seule la suppression reste possible dans le Studio (demande d'effacement).
// Identifiant « inscription.<uuid> » : document privé, invisible pour les lectures publiques du dataset.
// Les inscriptions plus anciennes (liste d'envoi) n'ont que l'adresse e-mail.
export const subscription = defineType({
  name: 'subscription',
  title: 'Inscription',
  type: 'document',
  icon: EnvelopeIcon,
  fields: [
    defineField({name: 'lastName', title: 'Nom', type: 'string', readOnly: true}),
    defineField({name: 'firstName', title: 'Prénom', type: 'string', readOnly: true}),
    defineField({name: 'specialty', title: 'Spécialité', type: 'string', readOnly: true}),
    defineField({name: 'email', title: 'Adresse e-mail', type: 'string', readOnly: true}),
    defineField({name: 'postalCode', title: 'Code postal', type: 'string', readOnly: true}),
    defineField({name: 'phone', title: 'Téléphone (rappel par sms)', type: 'string', readOnly: true}),
    defineField({name: 'hcpDeclared', title: 'Se déclare professionnel de santé', type: 'boolean', readOnly: true}),
    defineField({name: 'termsAccepted', title: 'A accepté les mentions légales', type: 'boolean', readOnly: true}),
    defineField({name: 'optOut', title: 'Refuse les communications électroniques', type: 'boolean', readOnly: true}),
    defineField({name: 'subscribedAt', title: 'Date d’inscription', type: 'datetime', readOnly: true}),
    defineField({name: 'source', title: 'Origine', type: 'string', readOnly: true}),
  ],
  orderings: [{title: 'Plus récentes', name: 'recent', by: [{field: 'subscribedAt', direction: 'desc'}]}],
  preview: {
    select: {email: 'email', last: 'lastName', first: 'firstName', specialty: 'specialty', date: 'subscribedAt'},
    prepare: ({email, last, first, specialty, date}) => {
      const name = [first, last].filter(Boolean).join(' ')
      const when = date ? new Date(date).toLocaleString('fr-FR', {dateStyle: 'long', timeStyle: 'short'}) : ''
      return {title: name || email, subtitle: [name ? email : '', specialty, when].filter(Boolean).join(' · ')}
    },
  },
})

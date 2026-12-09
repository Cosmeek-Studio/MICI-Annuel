import type {StructureResolver} from 'sanity/structure'
import {HomeIcon} from '@sanity/icons/Home'
import {CogIcon} from '@sanity/icons/Cog'
import {EnvelopeIcon} from '@sanity/icons/Envelope'
import {BellIcon} from '@sanity/icons/Bell'
import {SINGLETON_IDS} from './schemaTypes'

const singleton = (S: Parameters<StructureResolver>[0], id: string, title: string, icon: typeof HomeIcon) =>
  S.listItem().title(title).id(id).icon(icon).child(S.document().schemaType(id).documentId(SINGLETON_IDS[id] || id).title(title))

export const structure: StructureResolver = (S) =>
  S.list()
    .title('Contenu')
    .items([
      singleton(S, 'home', 'Page d’accueil', HomeIcon),
      S.divider(),
      S.documentTypeListItem('edition').title('Éditions'),
      S.documentTypeListItem('speaker').title('Intervenants'),
      S.documentTypeListItem('galleryItem').title('Cartes de galerie'),
      S.divider(),
      S.listItem().title('Inscriptions').id('subscriptions').icon(EnvelopeIcon).child(
        S.documentTypeList('subscription').title('Inscriptions').defaultOrdering([{field: 'subscribedAt', direction: 'desc'}]).initialValueTemplates([]),
      ),
      S.divider(),
      singleton(S, 'settings', 'Réglages du site', CogIcon),
      singleton(S, 'formSettings', 'Formulaire d’inscription', BellIcon),
    ])

import type {StructureResolver} from 'sanity/structure'
import {HomeIcon} from '@sanity/icons/Home'
import {CogIcon} from '@sanity/icons/Cog'

const singleton = (S: Parameters<StructureResolver>[0], id: string, title: string, icon: typeof HomeIcon) =>
  S.listItem().title(title).id(id).icon(icon).child(S.document().schemaType(id).documentId(id).title(title))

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
      singleton(S, 'settings', 'Réglages du site', CogIcon),
    ])

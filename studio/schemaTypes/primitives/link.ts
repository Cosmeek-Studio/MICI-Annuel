import {defineField, defineType} from 'sanity'
import {LinkIcon} from '@sanity/icons/Link'

// Lien typé : une seule primitive pour tous les boutons du site, un seul résolveur côté rendu (content/render.js, linkHref).
// Pas d'adresse saisie en texte libre pour un lien interne : l'éditeur choisit une section, une édition ou une page légale.

/** Sections de la page d'accueil, avec leur ancre (identifiants posés par content/render.js et index.html) */
export const SECTIONS = [
  {title: 'Plateau 3D (haut de page)', value: 'stage'},
  {title: 'Introduction', value: 'intro'},
  {title: 'Le concept', value: 'concept'},
  {title: 'Édition à venir', value: 'edition-a-venir'},
  {title: 'Inscription à l’édition (si le formulaire est affiché)', value: 'reservation'},
  {title: 'L’initiative Celltrion', value: 'celltrion'},
  {title: 'Inscription', value: 'inscription'},
  {title: 'Galerie', value: 'archive'},
  {title: 'Foire aux questions', value: 'faq'},
  {title: 'Pied de page', value: 'footer'},
]
export const LEGAL_PAGES = [
  {title: 'Mentions légales', value: 'mentions-legales'},
  {title: 'Politique de confidentialité', value: 'politique-de-confidentialite'},
  {title: 'Politique des cookies', value: 'politique-des-cookies'},
]
const KINDS = [
  {title: 'Section de la page', value: 'section'},
  {title: 'Édition (ouvre le plateau sur cette année)', value: 'edition'},
  {title: 'Page légale', value: 'legal'},
  {title: 'Site externe', value: 'url'},
  {title: 'Adresse e-mail', value: 'email'},
]

type Link = {kind?: string; section?: string; edition?: {_ref?: string}; legal?: string; url?: string; email?: string; href?: string}
const only = (kind: string) => ({parent}: {parent?: Link}) => parent?.kind !== kind
const requiredFor = (kind: string, label: string) => (value: unknown, ctx: {parent?: unknown}) =>
  (ctx.parent as Link | undefined)?.kind === kind && !value ? `${label} est obligatoire pour ce type de lien` : true

/** Cible d'un lien : section, édition, page légale, site externe ou e-mail. Commune au bouton et au lien dans un texte. */
const targetFields = () => [
  defineField({
    name: 'kind',
    title: 'Vers',
    type: 'string',
    options: {list: KINDS, layout: 'radio'},
    initialValue: 'section',
    validation: (rule) => rule.required(),
  }),
  defineField({
    name: 'section', title: 'Section', type: 'string', options: {list: SECTIONS}, hidden: only('section'),
    validation: (rule) => rule.custom(requiredFor('section', 'La section')),
  }),
  defineField({
    name: 'edition', title: 'Édition', type: 'reference', to: [{type: 'edition'}], hidden: only('edition'),
    validation: (rule) => rule.custom(requiredFor('edition', 'L’édition')),
  }),
  defineField({
    name: 'legal', title: 'Page légale', type: 'string', options: {list: LEGAL_PAGES}, hidden: only('legal'),
    validation: (rule) => rule.custom(requiredFor('legal', 'La page')),
  }),
  defineField({
    name: 'url', title: 'Adresse du site', type: 'url', hidden: only('url'),
    validation: (rule) => rule.uri({scheme: ['https', 'http']}).custom(requiredFor('url', 'L’adresse')),
  }),
  defineField({
    name: 'email', title: 'Adresse e-mail', type: 'string', hidden: only('email'),
    validation: (rule) => rule.email().custom(requiredFor('email', 'L’adresse e-mail')),
  }),
]

export const cta = defineType({
  name: 'cta',
  title: 'Bouton',
  type: 'object',
  icon: LinkIcon,
  fields: [
    defineField({name: 'label', title: 'Libellé', type: 'string', validation: (rule) => rule.required().max(40)}),
    ...targetFields(),
    // Ancien champ texte libre, converti par la migration « typed-links ». Visible seulement s'il reste rempli.
    defineField({
      name: 'href', title: 'Ancien lien (à remplacer)', type: 'string', readOnly: true,
      hidden: ({value}) => !value,
      description: 'Ancien format : choisissez « Vers » ci-dessus, puis videz ce champ.',
    }),
  ],
  options: {collapsible: false},
})

/** Lien posé sur un mot dans un texte enrichi (annotation) : le mot sert de libellé, la cible est celle du bouton. */
export const linkMark = defineType({
  name: 'linkMark',
  title: 'Lien',
  type: 'object',
  icon: LinkIcon,
  fields: targetFields(),
})

/** Usine : un champ « bouton » configuré, le même partout (ticker, sections, cartes) */
export const createLinkField = ({name = 'cta', title = 'Bouton', group, required = false}: {name?: string; title?: string; group?: string; required?: boolean} = {}) =>
  defineField({name, title, type: 'cta', group, validation: required ? (rule) => rule.required() : undefined})

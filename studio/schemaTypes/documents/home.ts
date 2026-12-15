import {createLinkField} from '../primitives/link'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {HomeIcon} from '@sanity/icons/Home'
import {heading, koLabel, PARAGRAPHS} from '../shared'

const section = (name: string, title: string, fields: ReturnType<typeof defineField>[]) =>
  defineField({name, title, type: 'object', group: name, fields, options: {collapsible: false}})

export const home = defineType({
  name: 'home',
  title: 'Page d’accueil',
  type: 'document',
  icon: HomeIcon,
  groups: [
    {name: 'intro', title: 'Introduction', default: true},
    {name: 'concept', title: 'Concept'},
    {name: 'cover', title: 'Édition à venir'},
    {name: 'experience', title: 'Expérience'},
    {name: 'celltrion', title: 'Celltrion'},
    {name: 'signup', title: 'Inscription'},
    {name: 'gallery', title: 'Galerie'},
    {name: 'faq', title: 'FAQ'},
  ],
  fields: [
    defineField({
      name: 'currentEdition',
      title: 'Édition affichée à l’ouverture du plateau 3D',
      type: 'reference',
      to: [{type: 'edition'}],
      group: 'intro',
      description: 'Par défaut, la plus récente.',
    }),
    section('intro', 'Introduction', heading({lede: true})),
    section('concept', 'Le concept', [
      ...heading({lede: true}),
      defineField({name: 'photo', title: 'Grande photo', type: 'figure'}),
      defineField({name: 'sideImage', title: 'Visuel de droite', type: 'figure'}),
      defineField({name: 'sidePill', title: 'Étiquette de droite', type: 'string'}),
      koLabel('sidePillKo'),
      defineField({name: 'sideText', title: 'Texte de droite', type: 'text', rows: 4, description: PARAGRAPHS}),
    ]),
    section('cover', 'Édition à venir', [
      ...heading({lede: true}),
      createLinkField(),
    ]),
    section('experience', 'L’expérience du débat', [
      ...heading({lede: true}),
      defineField({name: 'items', title: 'Temps forts', type: 'array', of: [defineArrayMember({type: 'experienceItem'})], validation: (rule) => rule.required().length(3).error('La maquette prévoit 3 temps forts')}),
    ]),
    section('celltrion', 'L’initiative Celltrion', [
      ...heading({lede: true}),
      defineField({name: 'image', type: 'figure', validation: (rule) => rule.required()}),
      createLinkField(),
    ]),
    section('signup', 'Prochaine édition / liste d’envoi', [
      ...heading({lede: true}),
      defineField({name: 'image', type: 'figure'}),
      defineField({name: 'placeholder', title: 'Texte du champ e-mail', type: 'string', validation: (rule) => rule.max(40)}),
      defineField({name: 'button', title: 'Libellé du bouton', type: 'string', validation: (rule) => rule.required().max(40)}),
      defineField({name: 'success', title: 'Message de confirmation', type: 'string', validation: (rule) => rule.required().max(120)}),
    ]),
    defineField({
      name: 'gallery',
      title: 'Cartes de la galerie',
      type: 'array',
      group: 'gallery',
      of: [defineArrayMember({type: 'reference', to: [{type: 'galleryItem'}]})],
      description: 'Glisser-déposer pour réordonner : les cartes se répartissent dans les colonnes dans cet ordre, ligne par ligne.',
      validation: (rule) => rule.required().min(4).max(40).unique(),
    }),
    section('faq', 'Foire aux questions', [
      defineField({name: 'pill', title: 'Étiquette', type: 'string'}),
      koLabel(),
      defineField({name: 'items', title: 'Questions', type: 'array', of: [defineArrayMember({type: 'faqItem'})], validation: (rule) => rule.required().min(1).max(12)}),
      defineField({name: 'image', type: 'figure'}),
    ]),
  ],
  preview: {prepare: () => ({title: 'Page d’accueil'})},
})

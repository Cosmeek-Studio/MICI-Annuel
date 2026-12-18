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
      // Pas d'étiquette en coréen ici : l'étiquette de cette section suit la direction artistique de l'édition annoncée.
      ...heading({lede: true}).filter((f) => f.name !== 'pillKo'),
      createLinkField(),
      defineField({
        name: 'date',
        title: 'Jour J',
        type: 'date',
        description: 'Date de l’édition annoncée : le compte à rebours (« J-… ») en est calculé chaque jour.',
        options: {dateFormat: 'DD/MM/YYYY'},
        validation: (rule) => rule.required(),
      }),
      defineField({name: 'countdownLabel', title: 'Libellé du compte à rebours', type: 'string', description: 'Ex. « Jours avant le départ »', validation: (rule) => rule.required().max(32)}),
      defineField({name: 'matchLabel', title: 'Libellé de l’affiche', type: 'string', description: 'Ex. « Au départ »', validation: (rule) => rule.max(24)}),
      defineField({name: 'teamA', title: 'Première équipe', type: 'string', description: 'Ex. « Équipe verte grimpeur »', validation: (rule) => rule.max(28)}),
      defineField({name: 'versus', title: 'Séparateur', type: 'string', description: 'Ex. « v.s. »', validation: (rule) => rule.max(8)}),
      defineField({name: 'teamB', title: 'Seconde équipe', type: 'string', description: 'Ex. « Équipe rouge sprinteur »', validation: (rule) => rule.max(28)}),
      defineField({
        name: 'infos',
        title: 'Infos pratiques',
        type: 'array',
        description: 'Bandeau du bas : lieu, date, horaires…',
        of: [defineArrayMember({
          type: 'object',
          name: 'coverInfo',
          title: 'Info',
          fields: [
            defineField({name: 'label', title: 'Libellé', type: 'string', description: 'Ex. « Date »', validation: (rule) => rule.required().max(16)}),
            defineField({name: 'value', title: 'Valeur', type: 'string', description: 'Ex. « 15.06.2027 »', validation: (rule) => rule.required().max(16)}),
            defineField({
              name: 'marker',
              title: 'Couleur du repère',
              type: 'string',
              options: {list: [{title: 'Gris', value: 'grey'}, {title: 'Jaune', value: 'yellow'}, {title: 'Rouge', value: 'red'}], layout: 'radio', direction: 'horizontal'},
              initialValue: 'grey',
            }),
          ],
          preview: {select: {title: 'value', subtitle: 'label'}},
        })],
        validation: (rule) => rule.max(3).error('La maquette prévoit 3 infos au plus'),
      }),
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

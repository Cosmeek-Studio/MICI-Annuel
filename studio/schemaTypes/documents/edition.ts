import {defineArrayMember, defineField, defineType} from 'sanity'
import {CalendarIcon} from '@sanity/icons/Calendar'
import {PARAGRAPHS} from '../shared'

const art = (name: string, title: string, description: string) =>
  defineField({name, title, type: 'image', description, fieldset: 'art'})

export const edition = defineType({
  name: 'edition',
  title: 'Édition',
  type: 'document',
  icon: CalendarIcon,
  groups: [
    {name: 'content', title: 'Contenu', default: true},
    {name: 'teams', title: 'Équipes'},
    {name: 'video', title: 'Best-of'},
    {name: 'stage', title: 'Plateau 3D'},
  ],
  fieldsets: [{name: 'art', title: 'Visuels du plateau', description: 'Laisser vide pour les écrans dessinés automatiquement.', options: {collapsible: true}}],
  fields: [
    defineField({
      name: 'year',
      title: 'Année',
      type: 'number',
      group: 'content',
      validation: (rule) =>
        rule.required().integer().min(2020).max(2100).custom(async (year, ctx) => {
          if (!year) return true
          const id = ctx.document?._id.replace(/^drafts\./, '')
          const n = await ctx.getClient({apiVersion: '2025-02-19'}).fetch(
            'count(*[_type == "edition" && year == $year && !(_id in [$id, "drafts." + $id])])', {year, id})
          return n === 0 || 'Une édition existe déjà pour cette année'
        }),
    }),
    defineField({name: 'theme', title: 'Thème', type: 'string', group: 'content', validation: (rule) => rule.required()}),
    defineField({name: 'date', title: 'Date affichée', type: 'string', group: 'content', description: 'Ex. « 30 juin 2026 »'}),
    defineField({name: 'time', title: 'Horaire', type: 'string', group: 'content', description: 'Ex. « 18h30 – 21h00 » ou « En replay »'}),
    defineField({name: 'summary', title: 'Résumé', type: 'text', rows: 5, group: 'content', description: PARAGRAPHS}),
    defineField({
      name: 'debates',
      title: 'Rappel des débats',
      type: 'array',
      group: 'content',
      of: [defineArrayMember({type: 'debate'})],
    }),
    defineField({name: 'teamA', title: 'Équipe de gauche', type: 'team', group: 'teams'}),
    defineField({name: 'teamB', title: 'Équipe de droite', type: 'team', group: 'teams'}),
    defineField({
      name: 'teaserFile',
      title: 'Vidéo du best-of',
      type: 'file',
      group: 'video',
      options: {accept: 'video/mp4,video/webm'},
      description: 'MP4 (H.264) ou WebM, 1080p maximum. Prioritaire sur le lien ci-dessous.',
    }),
    defineField({
      name: 'teaserUrl',
      title: 'Ou lien de la vidéo',
      type: 'url',
      group: 'video',
      description: 'Fichier .mp4 (Dropbox : remplacer dl=0 par raw=1) ou lien d’intégration YouTube / Vimeo.',
    }),
    defineField({
      name: 'lectern',
      title: 'Texte du pupitre central',
      type: 'array',
      group: 'stage',
      of: [defineArrayMember({type: 'string'})],
      validation: (rule) => rule.max(2),
      description: 'Deux lignes courtes, ex. « Quand l’IA » / « fait débat ».',
    }),
    defineField({
      name: 'set',
      title: 'Décor',
      type: 'string',
      group: 'stage',
      initialValue: 'classic',
      options: {
        layout: 'radio',
        list: [
          {title: 'Pupitres à moniteur encastré (2026)', value: 'classic'},
          {title: 'Façades imprimées sur socle (2025)', value: 'printed'},
          {title: 'Studio : pupitres ouverts, grands écrans derrière les équipes (2022 à 2024)', value: 'studio'},
        ],
      },
    }),
    defineField({
      name: 'ledsRight',
      title: 'Couleur des LED côté droit',
      type: 'string',
      group: 'stage',
      initialValue: 'A',
      options: {layout: 'radio', list: [{title: 'Équipe de gauche', value: 'A'}, {title: 'Équipe de droite', value: 'B'}]},
    }),
    art('wall', 'Mur LED', '16:9, 2048 px de large maximum'),
    art('tvA', 'Écran sur pied — gauche', '16:9, 1024 × 576'),
    art('tvB', 'Écran sur pied — droite', '16:9, 1024 × 576'),
    art('monitor', 'Télé centrale des pupitres', '16:9, 1024 × 576'),
    art('deskA', 'Façade pupitre gauche', 'Décor « façades imprimées », 2048 px de large maximum'),
    art('deskB', 'Façade pupitre droit', 'Décor « façades imprimées », 2048 px de large maximum'),
    art('lecternArt', 'Façade du pupitre central', 'Décor « façades imprimées »'),
    art('deskTV', 'Télés des pupitres', 'Décor « studio », 16:9, 1024 × 576 (par défaut : « #MICI CHALLENGE / Celltrion »)'),
  ],
  orderings: [{title: 'Année', name: 'year', by: [{field: 'year', direction: 'desc'}]}],
  preview: {
    select: {year: 'year', theme: 'theme'},
    prepare: ({year, theme}) => ({title: `Édition ${year ?? '—'}`, subtitle: theme}),
  },
})

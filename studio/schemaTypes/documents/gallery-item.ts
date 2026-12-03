import {defineArrayMember, defineField, defineType} from 'sanity'
import {ImagesIcon} from '@sanity/icons/Images'
import {PARAGRAPHS} from '../shared'

export const galleryItem = defineType({
  name: 'galleryItem',
  title: 'Carte de galerie',
  type: 'document',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'categories',
      title: 'Filtres',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      options: {
        layout: 'grid',
        list: [
          {title: 'Précédentes éditions', value: 'edition'},
          {title: 'Intervenants', value: 'speaker'},
          {title: 'Photos', value: 'photo'},
        ],
      },
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'speaker',
      title: 'Intervenant',
      type: 'reference',
      to: [{type: 'speaker'}],
      description: 'Carte « intervenant » : nom, spécialité, ville et portrait viennent de sa fiche.',
      hidden: ({document}) => !(document?.categories as string[] | undefined)?.includes('speaker'),
    }),
    defineField({name: 'title', title: 'Titre', type: 'string', description: 'Facultatif pour une carte intervenant (nom repris de la fiche).'}),
    defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS}),
    defineField({
      name: 'images',
      type: 'array',
      of: [defineArrayMember({type: 'figure'})],
      options: {layout: 'grid'},
      description: 'Plusieurs images : la carte devient un carrousel qui défile tout seul. Vide pour une carte intervenant : son portrait est utilisé.',
    }),
    defineField({
      name: 'format',
      title: 'Format de l’image',
      type: 'string',
      initialValue: 'sm',
      options: {
        layout: 'radio',
        list: [
          {title: 'Paysage (340 × 272)', value: 'sm'},
          {title: 'Paysage moyen (340 × 249)', value: 'mid'},
          {title: 'Bandeau (340 × 191)', value: 'wide'},
          {title: 'Carré', value: 'sq'},
          {title: 'Portrait (340 × 425)', value: 'tall'},
        ],
      },
    }),
    defineField({name: 'cta', title: 'Bouton (facultatif)', type: 'cta'}),
  ],
  preview: {
    select: {title: 'title', speaker: 'speaker.name', media: 'images.0', portrait: 'speaker.portrait', cats: 'categories'},
    prepare: ({title, speaker, media, portrait, cats}) => ({
      title: title || speaker || 'Sans titre',
      subtitle: (cats || []).map((c: string) => ({edition: 'Édition', speaker: 'Intervenant', photo: 'Photos'})[c] || c).join(' · '),
      media: media || portrait,
    }),
  },
})

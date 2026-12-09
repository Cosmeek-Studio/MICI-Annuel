import {createLinkField} from '../primitives/link'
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
      validation: (rule) =>
        rule.custom((v, {document}) => !(document?.categories as string[] | undefined)?.includes('speaker') || !!v || 'Choisissez l’intervenant de cette carte'),
    }),
    defineField({
      name: 'title', title: 'Titre', type: 'string', description: 'Facultatif pour une carte intervenant (nom repris de la fiche).',
      validation: (rule) => [
        rule.max(80).warning('80 caractères maximum conseillés'),
        rule.custom((v, {document}) => !!v || !!document?.speaker || 'Titre obligatoire (sauf carte intervenant)'),
      ],
    }),
    defineField({name: 'text', title: 'Texte', type: 'text', rows: 4, description: PARAGRAPHS, validation: (rule) => rule.max(400).warning('400 caractères maximum conseillés')}),
    defineField({
      name: 'images',
      type: 'array',
      of: [defineArrayMember({type: 'figure'})],
      options: {layout: 'grid'},
      description: 'Plusieurs images : la carte devient un carrousel qui défile tout seul. Vide pour une carte intervenant : son portrait est utilisé.',
      validation: (rule) => [
        rule.max(8),
        rule.custom((v, {document}) => (Array.isArray(v) && v.length > 0) || !!document?.speaker || 'Au moins une image (sauf carte intervenant)'),
      ],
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
    createLinkField({title: 'Bouton (facultatif)'}),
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

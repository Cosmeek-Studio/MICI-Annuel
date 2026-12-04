import {defineField, defineType} from 'sanity'
import {ImageIcon} from '@sanity/icons/Image'

// Image avec point focal (hotspot) : le site recadre automatiquement selon le format de chaque emplacement.
export const figure = defineType({
  name: 'figure',
  title: 'Image',
  type: 'image',
  icon: ImageIcon,
  options: {hotspot: true},
  fields: [
    defineField({
      name: 'alt',
      title: 'Texte alternatif',
      type: 'string',
      description: 'Décrit l’image pour les lecteurs d’écran. Laisser vide si l’image est purement décorative.',
    }),
  ],
})

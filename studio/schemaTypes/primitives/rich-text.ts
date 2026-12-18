import {defineArrayMember, defineType} from 'sanity'

// Texte court enrichi : paragraphes, gras et liens (même cible que les boutons, résolue par linkHref dans content/render.js).
// Pas de titres ni de listes : il sert aux mentions et aux cases à cocher du formulaire d'inscription.
export const richText = defineType({
  name: 'richText',
  title: 'Texte enrichi',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: [{title: 'Paragraphe', value: 'normal'}],
      lists: [],
      marks: {
        decorators: [{title: 'Gras', value: 'strong'}],
        annotations: [defineArrayMember({type: 'inlineLink', title: 'Lien'})],
      },
    }),
  ],
})

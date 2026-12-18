import {defineField, defineType} from 'sanity'

// Champ du formulaire d'inscription : libellé et texte d'exemple. Le caractère obligatoire est fixé par le site
// (api/subscribe.js) : un astérisque est ajouté au libellé des champs obligatoires.
export const formField = defineType({
  name: 'formField',
  title: 'Champ',
  type: 'object',
  fields: [
    defineField({name: 'label', title: 'Libellé', type: 'string', description: 'Sans astérisque : il est ajouté aux champs obligatoires.', validation: (rule) => rule.required().max(32)}),
    defineField({name: 'placeholder', title: 'Texte d’exemple', type: 'string', description: 'Affiché en gris dans le champ vide.', validation: (rule) => rule.max(40)}),
  ],
  options: {columns: 2},
})

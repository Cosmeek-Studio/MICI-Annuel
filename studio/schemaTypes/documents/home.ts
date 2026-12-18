import {createLinkField} from '../primitives/link'
import {defineArrayMember, defineField, defineType, type Rule} from 'sanity'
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
    {name: 'gallery', title: 'Rétrospective (galerie)'},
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
      // Bandeau condensé (Figma « Piste B — Bandeau condensé ») : titre et texte courts pour tenir sur 240 px de haut.
      // L'affiche des équipes et les infos pratiques servent aussi au visuel du formulaire d'inscription.
      ...heading({lede: true}).filter((f) => f.name !== 'pillKo').map((f) => {
        if (f.name === 'title') return {...f, description: 'Deux lignes au plus (un retour à la ligne est conservé sur grand écran).', validation: (rule: Rule) => [
          rule.required(),
          rule.max(48).warning('48 caractères maximum conseillés'),
          rule.custom((v?: string) => (v || '').split('\n').length <= 2 || 'Deux lignes au plus'),
        ]}
        if (f.name === 'text') return {...f, validation: (rule: Rule) => rule.max(200).warning('200 caractères maximum conseillés')}
        return f
      }),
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
            defineField({name: 'value', title: 'Valeur', type: 'string', description: 'Ex. « 30.06.2027 »', validation: (rule) => rule.required().max(16)}),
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
    // Formulaire d'inscription à l'édition annoncée (Figma « Section / Inscription édition »). Le visuel de gauche
    // (affiche, infos pratiques, compte à rebours) reprend la section « Édition à venir » : rien à ressaisir ici.
    section('signup', 'Inscription à l’édition', [
      ...heading({lede: true}),
      defineField({
        name: 'fields',
        title: 'Champs du formulaire',
        type: 'object',
        description: 'Nom, prénom, spécialité et e-mail sont obligatoires ; code postal et téléphone sont facultatifs.',
        options: {collapsible: true, collapsed: false},
        fields: [
          defineField({name: 'lastName', title: 'Nom', type: 'formField', validation: (rule) => rule.required()}),
          defineField({name: 'firstName', title: 'Prénom', type: 'formField', validation: (rule) => rule.required()}),
          defineField({name: 'specialty', title: 'Spécialité', type: 'formField', validation: (rule) => rule.required()}),
          defineField({
            name: 'specialties',
            title: 'Spécialités proposées',
            type: 'array',
            of: [defineArrayMember({type: 'string', validation: (rule) => rule.required().max(60)})],
            description: 'Liste déroulante du champ « Spécialité », dans cet ordre.',
            validation: (rule) => rule.required().min(2).max(30).unique(),
          }),
          defineField({name: 'email', title: 'E-mail', type: 'formField', validation: (rule) => rule.required()}),
          defineField({name: 'postalCode', title: 'Code postal', type: 'formField', validation: (rule) => rule.required()}),
          defineField({name: 'phone', title: 'Téléphone (rappel de l’évènement)', type: 'formField', validation: (rule) => rule.required()}),
          defineField({name: 'phoneHint', title: 'Précision sous le téléphone', type: 'text', rows: 2, description: 'Ex. « En renseignant un numéro de téléphone, j’accepte de recevoir un sms de rappel… »', validation: (rule) => rule.max(160)}),
        ],
      }),
      defineField({
        name: 'consents',
        title: 'Cases à cocher',
        type: 'object',
        options: {collapsible: true, collapsed: false},
        fields: [
          defineField({name: 'hcp', title: 'Déclaration de professionnel de santé (obligatoire)', type: 'richText', validation: (rule) => rule.required().max(1)}),
          defineField({name: 'terms', title: 'Acceptation des mentions légales (obligatoire)', type: 'richText', description: 'Sélectionner « Mentions légales » puis ajouter un lien vers la page légale.', validation: (rule) => rule.required().max(1)}),
          defineField({name: 'optOut', title: 'Refus des communications (facultatif)', type: 'richText', validation: (rule) => rule.required().max(1)}),
        ],
      }),
      defineField({name: 'button', title: 'Libellé du bouton', type: 'string', validation: (rule) => rule.required().max(40)}),
      defineField({name: 'success', title: 'Message de confirmation', type: 'string', validation: (rule) => rule.required().max(160)}),
      defineField({name: 'notice', title: 'Mentions sous le formulaire', type: 'richText', description: 'Traitement des données personnelles. Un paragraphe par bloc ; liens vers les pages légales, l’adresse du DPO, la CNIL.', validation: (rule) => rule.max(10)}),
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

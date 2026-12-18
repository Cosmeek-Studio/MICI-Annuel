import {at, defineMigration, set, unset} from 'sanity/migrate'

// Formulaire d'inscription à l'édition 2027 (Figma « Section / Inscription édition ») et bandeau condensé
// (« Piste B — Bandeau condensé ») : remplace la liste d'envoi (adresse seule) par le formulaire complet.
// Écrase les champs de la section « Inscription » (c'est le but) ; l'ancienne photo, le texte du champ e-mail et
// l'étiquette en coréen (qui traduisait l'ancienne étiquette) sont retirés.
// Le titre du bandeau « Édition à venir » passe sur deux lignes s'il en a davantage.
// À lancer une fois, après avoir mis en ligne le site et déployé le Studio :
//   npx sanity migration run signup-2027            (essai à blanc : affiche les changements)
//   npx sanity migration run signup-2027 --no-dry-run

type Span = string | {text: string; strong?: boolean; link?: Record<string, string>}
let n = 0
const key = () => `k${(n++).toString(36)}`
/** Un paragraphe de texte enrichi (studio/schemaTypes/primitives/rich-text.ts) */
function block(...spans: Span[]) {
  const markDefs: Record<string, unknown>[] = []
  const children = spans.map((s) => {
    const span = typeof s === 'string' ? {text: s} : s
    const marks: string[] = []
    if (span.strong) marks.push('strong')
    if (span.link) {
      const k = key()
      markDefs.push({_key: k, _type: 'inlineLink', ...span.link})
      marks.push(k)
    }
    return {_key: key(), _type: 'span', text: span.text, marks}
  })
  return {_key: key(), _type: 'block', style: 'normal', markDefs, children}
}
const field = (label: string, placeholder: string) => ({_type: 'formField', label, placeholder})

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
/** « 2027-06-15 » -> « 15 juin 2027 » */
const longDate = (iso?: string) => {
  const [y, m, d] = String(iso || '').split('-').map(Number)
  return y && m && d ? `${d === 1 ? '1er' : d} ${MONTHS[m - 1]} ${y}` : ''
}

export default defineMigration({
  title: 'Inscription : formulaire de l’édition 2027',
  documentTypes: ['home'],
  filter: '_id == "home"',
  migrate: {
    document(doc) {
      const cover = (doc.cover || {}) as {date?: string; title?: string}
      const when = longDate(cover.date)
      const title = String(cover.title || '')
      return [
        ...(title.split('\n').length > 2 ? [at('cover.title', set('Rendez-vous sur\nla ligne de départ.'))] : []),
        at('signup.pill', set('Inscriptions ouvertes · Édition 2027')),
        at('signup.pillKo', unset()),
        at('signup.title', set('Réservez votre place pour\nle MICI Challenge 2027.')),
        at('signup.text', set(`Le MICI Challenge est réservé aux professionnels de santé. Remplissez le formulaire ci-dessous pour prendre le départ avec nous${when ? ` le ${when}` : ''}.`)),
        at('signup.image', unset()),
        at('signup.placeholder', unset()),
        at('signup.fields', set({
          lastName: field('Nom', 'Votre nom'),
          firstName: field('Prénom', 'Votre prénom'),
          specialty: field('Spécialité', 'Sélectionnez votre spécialité'),
          // Liste à valider avec Celltrion
          specialties: ['Gastro-entérologue', 'Chirurgien digestif', 'Médecin généraliste', 'Interne', 'Infirmier(ère)', 'Pharmacien(ne)', 'Diététicien(ne)', 'Autre'],
          email: field('Email', 'nom@exemple.fr'),
          postalCode: field('Code postal', 'Code postal'),
          phone: field('Rappel de l’évènement', 'Numéro de téléphone'),
          phoneHint: 'En renseignant un numéro de téléphone, j’accepte de recevoir un sms de rappel avant l’évènement.',
        })),
        at('signup.consents', set({
          hcp: [block('Je suis un professionnel de santé et je déclare sur l’honneur être un professionnel de santé en exercice, en cas de fausse déclaration, Celltrion Healthcare France SAS ne pourra en aucun cas être tenu responsable.')],
          terms: [block('J’ai lu et j’accepte les ', {text: 'Mentions légales', link: {kind: 'legal', legal: 'mentions-legales'}}, '.')],
          optOut: [block('Je m’oppose à recevoir toute communication électronique de la part de CELLTRION HEALTHCARE France.')],
        })),
        at('signup.button', set('Je m’inscris')),
        at('signup.success', set('Merci ! Votre inscription est enregistrée. Rendez-vous sur la ligne de départ.')),
        at('signup.notice', set([
          block('Vos données font l’objet d’un traitement sous la responsabilité de CELLTRION HEALTHCARE France, destiné à vous faire bénéficier d’une inscription et accès adéquats, sur le fondement d’une obligation contractuelle. Aucune inscription ne peut intervenir sans remplir les champs marqués d’un astérisque.'),
          block('Par ailleurs, et sauf opposition de votre part comme prévue ci-dessous, CELLTRION HEALTHCARE France pourra, sur la base de son intérêt légitime, également utiliser vos données à des fins de communication et vous tenir informés de ses actualités en rapport avec votre domaine d’activité professionnel.'),
          block('Vos données sont conservées 3 ans à partir de votre dernière prise de contact (clique dans un email par exemple). CELLTRION HEALTHCARE France est seul destinataire de vos informations, à l’exclusion ses sous-traitants techniques.'),
          block(
            'Vous disposez du droit de demander, à l’adresse ',
            {text: 'dpo.cthc.fr@celltrionhc.com', link: {kind: 'email', email: 'dpo.cthc.fr@celltrionhc.com'}},
            ', l’accès, la rectification, la portabilité et/ou l’effacement de vos données à caractère personnel, ainsi que de limiter le traitement de ces dernières, de vous opposer à leur traitement, de ne pas faire l’objet d’une décision automatisée et du droit de définir le sort de vos données post-mortem.',
          ),
          block('Vous disposez également du droit d’introduire une réclamation auprès de la ', {text: 'CNIL', link: {kind: 'url', url: 'https://www.cnil.fr/'}}, '.'),
          block('Pour en savoir plus, nous vous laissons de consulter notre ', {text: 'Politique de confidentialité', link: {kind: 'legal', legal: 'politique-de-confidentialite'}}, '.'),
        ])),
      ]
    },
  },
})

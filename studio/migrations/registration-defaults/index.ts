import {at, defineMigration, setIfMissing} from 'sanity/migrate'

// Section « Inscription à l'édition » de la page d'accueil : remplie avec les textes de la maquette
// (Figma « MICI Annuelle », nœud 2422:142), formulaire masqué. Ne remplace rien de déjà saisi.
// À lancer une fois, après avoir déployé le Studio :
//   npx sanity migration run registration-defaults --no-dry-run
// Puis, dans le Studio : relire les textes et les spécialités, cocher « Afficher le formulaire », publier.

type Part = string | {text: string; strong?: boolean; link?: Record<string, string>}
let n = 0
const key = () => `k${(n++).toString(36)}`
/** Paragraphe de texte enrichi : morceaux de texte, en gras et/ou liés (même cible que les boutons, voir primitives/link.ts) */
function block(...parts: Part[]) {
  const markDefs: {_key: string; _type: string}[] = []
  const children = parts.map((p) => {
    const part = typeof p === 'string' ? {text: p} : p
    const marks: string[] = part.strong ? ['strong'] : []
    if (part.link) {
      const k = key()
      markDefs.push({_key: k, _type: 'linkMark', ...part.link})
      marks.push(k)
    }
    return {_key: key(), _type: 'span', text: part.text, marks}
  })
  return {_key: key(), _type: 'block', style: 'normal', markDefs, children}
}
const consent = (required: boolean, ...parts: Part[]) => ({_key: key(), _type: 'registrationConsent', required, text: [block(...parts)]})

export default defineMigration({
  title: 'Inscription à l’édition : textes de la maquette',
  documentTypes: ['home'],
  filter: '_id == "home"',
  migrate: {
    document() {
      return [
        at('registration', setIfMissing({
          enabled: false,
          event: 'MICI Challenge 2027',
          pill: 'Inscription',
          title: 'Réservez votre place pour le MICI Challenge 2027',
          specialties: [
            'Hépato-gastroentérologue',
            'Gastro-entérologue pédiatre',
            'Chirurgien digestif',
            'Interne',
            'Infirmier(ère)',
            'Pharmacien(ne)',
            'Autre',
          ],
          phoneNote: 'En renseignant un numéro de téléphone, j’accepte de recevoir un SMS de rappel avant l’évènement.',
          notice: [
            block('Vos données font l’objet d’un traitement sous la responsabilité de CELLTRION HEALTHCARE France, destiné à vous faire bénéficier d’une inscription et d’un accès adéquats, sur le fondement d’une obligation contractuelle. Aucune inscription ne peut intervenir sans remplir les champs marqués d’un astérisque.'),
            block('Par ailleurs, et sauf opposition de votre part comme prévu ci-dessous, CELLTRION HEALTHCARE France pourra, sur la base de son intérêt légitime, également utiliser vos données à des fins de communication et vous tenir informés de ses actualités en rapport avec votre domaine d’activité professionnel.'),
            block('Vos données sont conservées 3 ans à partir de votre dernière prise de contact (clic dans un e-mail par exemple). CELLTRION HEALTHCARE France est seul destinataire de vos informations, à l’exclusion de ses sous-traitants techniques.'),
            block(
              'Vous disposez du droit de demander, à l’adresse ',
              {text: 'dpo.cthc.fr@celltrionhc.com', strong: true, link: {kind: 'email', email: 'dpo.cthc.fr@celltrionhc.com'}},
              ', l’accès, la rectification, la portabilité et/ou l’effacement de vos données à caractère personnel, ainsi que de limiter le traitement de ces dernières, de vous opposer à leur traitement, de ne pas faire l’objet d’une décision automatisée et du droit de définir le sort de vos données post-mortem.',
            ),
            block(
              'Vous disposez également du droit d’introduire une réclamation auprès de la CNIL ',
              {text: 'https://www.cnil.fr/', link: {kind: 'url', url: 'https://www.cnil.fr/'}},
              '.',
            ),
            block(
              'Pour en savoir plus, nous vous invitons à consulter notre ',
              {text: 'Politique de confidentialité', strong: true, link: {kind: 'legal', legal: 'politique-de-confidentialite'}},
              '.',
            ),
          ],
          consents: [
            consent(true, 'Je suis un professionnel de santé et je déclare sur l’honneur être un professionnel de santé en exercice. En cas de fausse déclaration, Celltrion Healthcare France SAS ne pourra en aucun cas être tenu responsable.'),
            consent(true, 'J’ai lu et j’accepte les ', {text: 'Mentions légales', strong: true, link: {kind: 'legal', legal: 'mentions-legales'}}, '.'),
            consent(false, 'Je m’oppose à recevoir toute communication électronique de la part de CELLTRION HEALTHCARE France.'),
          ],
          button: 'Je participe',
          success: 'Merci, votre inscription est bien enregistrée.',
        })),
      ]
    },
  },
})

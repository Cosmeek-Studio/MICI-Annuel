import {at, defineMigration, setIfMissing} from 'sanity/migrate'

// Remplit les nouveaux réglages du site avec ce qui était jusqu'ici écrit en dur dans le HTML
// (navigation, page 404) et fixe les valeurs sûres de pré-lancement (pas d'indexation).
// Ne remplace rien de déjà saisi. À lancer une fois, après avoir déployé le Studio :
//   npx sanity migration run site-defaults --no-dry-run
const navItem = (key: string, label: string, section: string) => ({_key: key, _type: 'cta', label, kind: 'section', section})

export default defineMigration({
  title: 'Réglages du site : valeurs par défaut',
  documentTypes: ['settings'],
  filter: '_id == "settings"',
  migrate: {
    document() {
      return [
        at('nav', setIfMissing([
          navItem('concept', 'LE CONCEPT', 'concept'),
          navItem('celltrion', 'L’initiative Celltrion', 'celltrion'),
          navItem('faq', 'FAQ', 'faq'),
          navItem('inscription', 'INSCRIPTION', 'inscription'),
        ])),
        at('notFound', setIfMissing({
          title: 'Cette page n’existe pas.',
          text: 'L’adresse a peut-être changé. Le plateau, les éditions et les inscriptions sont sur la page d’accueil.',
          cta: {_type: 'cta', label: 'Revenir au plateau', kind: 'section', section: 'stage'},
        })),
        at('indexing', setIfMissing(false)),
        at('protect', setIfMissing(false)),
      ]
    },
  },
})

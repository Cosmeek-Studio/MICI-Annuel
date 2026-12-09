import {at, defineMigration, set, unset} from 'sanity/migrate'

// Convertit les anciens boutons (champ texte « href ») en liens typés (kind + cible).
// À lancer une fois, après avoir déployé le Studio :
//   npx sanity migration run typed-links            (essai à blanc : affiche les changements)
//   npx sanity migration run typed-links --no-dry-run
const SECTION_ALIASES: Record<string, string> = {'edition-2026': 'edition-a-venir'}
const LEGAL = /(?:^|\/)legal\/([a-z-]+)\.html$/

export default defineMigration({
  title: 'Boutons : liens typés',
  documentTypes: ['home', 'settings', 'galleryItem'],
  migrate: {
    async object(node, _path, ctx) {
      const o = node as {_type?: string; href?: string; kind?: string}
      if (o._type !== 'cta' || !o.href || o.kind) return
      const href = o.href.trim()
      const ops = (kind: string, field: string, value: unknown) => [at('kind', set(kind)), at(field, set(value)), at('href', unset())]
      if (href.startsWith('mailto:')) return ops('email', 'email', href.slice(7))
      if (/^https?:\/\//.test(href)) return ops('url', 'url', href)
      const legal = href.match(LEGAL)
      if (legal) return ops('legal', 'legal', legal[1])
      if (href.startsWith('#')) {
        const anchor = SECTION_ALIASES[href.slice(1)] || href.slice(1)
        const year = anchor.match(/^edition-(\d{4})$/)?.[1]
        if (year) {
          const id = await ctx.client.fetch<string | null>('*[_type == "edition" && year == $year][0]._id', {year: Number(year)})
          if (id) return ops('edition', 'edition', {_type: 'reference', _ref: id})
        }
        return ops('section', 'section', anchor)
      }
      return undefined // format inconnu : laissé tel quel, visible dans le Studio (« Ancien lien »)
    },
  },
})

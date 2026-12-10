# Conventions du projet (pour les agents et les développeurs)

Site Vite statique, contenus Sanity injectés au build, hébergé sur Vercel. Voir `README.md` pour le détail.

## Contenus
- **Le front consomme, il ne suppose pas.** Tout texte, lien ou image visible vient de Sanity (`content/query.js` → `content/render.js`). Pas de texte éditorial en dur dans le HTML ou le JS ; un repli en code n'est acceptable que le temps d'une migration, signalé comme tel.
- **Une seule requête GROQ** (`content/query.js`). Les choix qui dépendent du contenu (portrait de l'édition, par exemple) se résolvent dans la requête, pas dans le front.
- **Marqueurs** `<!--@nom-->` dans les gabarits HTML, remplacés au build par `renderPage`. Les pages légales et la 404 n'utilisent que les blocs partagés (`seo`, `ticker`, `nav`, `footer`).
- **Liens** : toujours le type `cta` (`studio/schemaTypes/primitives/link.ts`, champ via `createLinkField`), résolus par `linkHref`. Jamais de champ `href` libre.
- **Validations** : chaque champ éditorial a ses règles (obligatoire, longueur, nombre d'éléments) pour que la mise en page tienne.
- **Données personnelles** : documents à identifiant à point (`inscription.<uuid>`, `private.*`), lisibles seulement avec un jeton.
- **Changement de forme des données** : une migration dans `studio/migrations/`, documentée dans le README.

## Secrets
- Jetons et mots de passe uniquement dans les variables d'environnement Vercel (`.env.local` en local, ignoré par git). Jamais dans Sanity ni dans le dépôt.
- Le Studio porte les interrupteurs (indexation, protection), pas les identifiants.

## Front
- **Une seule boucle requestAnimationFrame** : `onFrame()` de `src/ticker.js`. L'abonné renvoie `false` quand il n'a plus rien à animer ; la boucle s'arrête d'elle-même.
- Respecter `prefers-reduced-motion` (Lenis, apparitions au scroll, carrousels).
- Images via le CDN Sanity (`imgUrl`, `srcset`), jamais de fichiers lourds dans `public/`.
- Vidéos hébergées hors du CMS (lien externe).

## SEO
- Indexation coupée par défaut, ouverte depuis les Réglages Sanity. `robots.txt` et `sitemap.xml` sont générés au build.

## Vérifier avant de pousser
```bash
npm run build
cd studio && npx tsc --noEmit
```
Puis ouvrir `npm run preview` : accueil, lien vers une édition, pages légales, 404.

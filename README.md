# MICI Annuel

Site du MICI Challenge (Figma « MICI Annuelle », page de référence : nœud `2148:2`).
Site statique Vite. Les contenus sont gérés dans **Sanity** et injectés dans le HTML **au build**. Le site est hébergé sur **Vercel**.
Le hero est un **rendu 3D interactif du plateau** (three.js, scène procédurale).

## Lancer

```bash
npm install
npm run dev            # développement : contenus lus en direct dans Sanity (repli sur l'instantané)
npm run build          # production -> dist/
npm run preview        # sert dist/ sur http://localhost:4173
npm run content:pull   # met à jour content/snapshot.json depuis Sanity
npm run studio         # Studio Sanity en local (http://localhost:3333)
```

## Contenus : Sanity

- **Projet** `1lwqjv2v`, dataset `production` (lecture publique, aucun jeton nécessaire pour lire).
- **Studio** : dossier `studio/` (Sanity v6, interface en français).
  - Le déployer sur `https://mici-challenge.sanity.studio` avec `cd studio && npm install && npm run deploy`.
  - Il contient :
    - **Page d'accueil** : chaque section, la sélection et l'ordre des cartes de la galerie, l'édition affichée par défaut.
      - « Édition à venir » : teaser de la prochaine édition, dans sa direction artistique (Figma « P3 · Teaser 2027 — Compte à rebours », nœud `2364:3`). Étiquette, titre, texte, bouton, affiche des deux équipes, libellé du compte à rebours et infos pratiques (3 au plus, avec la couleur du repère). Le champ « Jour J » sert au compte à rebours « J-… » : écrit au build, puis recalculé dans le navigateur au jour du visiteur (heure de Paris), il n'exige donc pas de republier chaque jour.
      - « Inscription à l’édition » : grand formulaire d’inscription à une édition (Figma « MICI Annuelle », nœud `2422:142`, remis dans la direction artistique du site), placé sous « Édition à venir ». Il n’apparaît que si « Afficher le formulaire » est coché : voir [Formulaire d’inscription à une édition](#formulaire-dinscription-à-une-édition).
      - « Étiquette en coréen » : l'étiquette s'affiche d'abord en coréen, puis se retourne vers l'arrière pour révéler le français quand la section apparaît. Laissé vide : étiquette fixe, en français. Pour l'instant, seule la section « Concept » l'utilise.
    - **Éditions** : thème, date, équipes (deux, ou trois pour le décor « studio »), résumé, rappel des débats, best-of (lien vers une vidéo hébergée hors du CMS, image d'attente) et visuels du plateau.
    - **Intervenants** : nom, spécialité, ville, portrait par défaut (galerie) et **portraits par édition**.
      - Le portrait change d'une édition à l'autre pour suivre sa direction artistique. Le panneau « Les intervenants » d'une édition affiche celui de l'année, à défaut le portrait par défaut, sinon les initiales sur la couleur de l'équipe.
    - **Cartes de galerie**.
    - **Réglages** : bandeau, menu, référencement (URL du site, indexation, favicons), pied de page, page 404, protection par mot de passe.
    - **Inscriptions aux éditions** : réponses au formulaire « Inscription à l’édition » (lecture seule ; suppression possible pour une demande d'effacement).
    - **Liste d’envoi** : adresses laissées dans le bloc « Inscription » (lecture seule ; suppression possible pour une demande d'effacement).
    - **Formulaire d'inscription** : adresses à prévenir à chaque nouvelle inscription (liste d’envoi et éditions).
- **Au build**, `content/vite-plugin.js` interroge Sanity (`content/query.js`, une seule requête GROQ) et remplace les marqueurs `<!--@…-->` de `index.html` par le HTML généré (`content/render.js`).
  - Les images sont servies par le CDN Sanity, recadrées selon le point d'intérêt choisi dans le Studio.
  - Elles sont déclinées en `srcset` au format WebP/AVIF automatique.
  - Les données de la scène 3D (éditions, équipes, visuels) sont injectées dans `<script id="stage-data">`.
- **Repli** : si Sanity ne répond pas, le build utilise `content/snapshot.json`.
  - Sur Vercel, `SANITY_STRICT=1` fait échouer le build plutôt que de publier un contenu périmé.
  - Penser à `npm run content:pull` de temps en temps pour garder l'instantané à jour.
- Variables facultatives : `SANITY_PROJECT_ID`, `SANITY_DATASET`.
- **Liens** : un seul type (`cta`, `studio/schemaTypes/primitives/link.ts`). L'éditeur choisit une section, une édition, une page légale, une URL ou une adresse e-mail ; le site calcule l'adresse (`linkHref` dans `content/render.js`).
  - Un lien vers une édition (`#edition-2024`) ouvre le plateau sur cette année.
- **Pages partagées** : bandeau, menu et pied de page viennent des Réglages sur toutes les pages (accueil, pages légales, 404).

### Migrations (après chaque déploiement du Studio qui en apporte une)
Dans `studio/` :
```bash
npx sanity migration run typed-links --no-dry-run     # anciens liens « href » -> liens typés
npx sanity migration run site-defaults --no-dry-run   # menu, page 404, indexation et protection par défaut
npx sanity migration run cover-2027 --no-dry-run      # « Édition à venir » : annonce 2026 -> teaser 2027 (écrase la section)
npx sanity migration run registration-defaults --no-dry-run  # « Inscription à l’édition » : textes de la maquette, formulaire masqué
```
Sans `--no-dry-run`, la commande montre les changements sans rien écrire. Tant qu'elles n'ont pas tourné, le site lit encore les anciens liens et un menu par défaut.

### Republier à chaque publication dans le Studio (à faire une fois)
1. **Vercel**, projet `mici-annuel` : Settings → Git → Deploy Hooks → créer un hook sur la branche de production, puis copier l'URL.
2. **Sanity** : sanity.io/manage → projet → API → Webhooks → *Create webhook*, avec les réglages suivants :
   - URL : celle du hook Vercel
   - Dataset : `production`
   - Déclencheurs : Create, Update, Delete
   - Filtre : `_type in ["home","settings","edition","speaker","galleryItem"]` (pas les inscriptions : une inscription ne doit pas republier le site)
   - Méthode : POST
   - « Drafts » décoché
3. **Domaine définitif** : l'ajouter aux origines CORS du projet Sanity (sanity.io/manage → API → CORS origins, sans « Allow credentials »).
   - C'est nécessaire, sinon les visuels du plateau 3D (textures WebGL) ne se chargent pas.
   - Origines déjà autorisées : `localhost:3333/4173/5173` et `https://*.vercel.app`.

## Formulaire d'inscription (liste d'envoi)
`api/subscribe.js` est une fonction Vercel (`POST /api/subscribe`).
- Elle enregistre l'adresse dans Sanity (document `subscription`), puis prévient les destinataires saisis dans le Studio.
- **Données personnelles** : le dataset est en lecture publique. Les inscriptions et les réglages du formulaire ont donc un identifiant à point (`inscription.<uuid>`, `private.formSettings`) : Sanity ne les sert qu'avec un jeton.
- **Anti-spam** : champ piège invisible, délai minimal de saisie (2 s), 5 envois par adresse IP toutes les 10 minutes, doublons ignorés. Un robot reçoit une réponse « OK » sans que rien soit enregistré.
- **Variables d'environnement** (Vercel → Settings → Environment Variables ; en local, `.env.local`) :
  - `SANITY_WRITE_TOKEN` (obligatoire) : jeton Sanity « Editor » (sanity.io/manage → API → Tokens). Sans lui, le formulaire affiche une erreur.
  - `RESEND_API_KEY` et `MAIL_FROM` (facultatifs) : envoi des notifications par Resend, depuis une adresse d'un domaine vérifié chez Resend.
- En local, `npm run dev` sert aussi `/api/subscribe` (même fonction) ; `npm run preview` ne le sert pas.

## Formulaire d'inscription à une édition
Section « Inscription à l’édition » de la page d’accueil, à ajouter quand une édition ouvre ses inscriptions.
- **Afficher / masquer** : Page d’accueil → Inscription à l’édition → « Afficher le formulaire », puis publier (le site se republie).
  - Masqué : la section disparaît, les liens qui pointent vers elle (menu, boutons « Vers : Section → Inscription à l’édition ») aussi, et `api/register.js` refuse les envois.
  - Pour une nouvelle édition : changer « Édition concernée » (ex. « MICI Challenge 2028 ») et le titre ; les inscriptions restent rangées par édition.
- **Dans le Studio** : étiquette, titre, texte, visuel de gauche, liste des spécialités, note sous le téléphone, mentions sur les données personnelles et cases à cocher (texte enrichi : gras et liens), bouton, message de confirmation.
  - Chaque case peut être obligatoire ou non. Le texte des cases, tel qu’affiché, est enregistré avec chaque inscription, coché ou non.
  - Visuel de la maquette (damier orange) : `design/inscription-visuel.png`, à importer dans « Visuel de gauche ». Il est masqué sur mobile.
- **Champs** (fixes, vérifiés dans le navigateur puis par la fonction) : nom*, prénom*, spécialité* (liste du Studio), e-mail*, code postal (5 chiffres), téléphone (rappel par SMS). Leurs libellés sont dans `content/render.js` (`BOOKING_FIELDS`).
- **Enregistrement** : `api/register.js` (`POST /api/register`) relit la section dans Sanity à chaque envoi, vérifie les champs et les cases obligatoires, puis crée un document `registration` à identifiant à point (`reservation.<uuid>`, privé). Même adresse pour la même édition : rien de nouveau.
- **Anti-spam et notification** : comme la liste d’envoi (champ piège, délai de 2 s, 5 envois par IP toutes les 10 minutes ; e-mail aux destinataires de « Formulaire d'inscription »). Mêmes variables d’environnement. Outils communs : `api/_shared.js`.
- En local, `npm run dev` sert aussi `/api/register`.

## Hébergement : Vercel
`vercel.json` contient les réglages suivants :
- **Build** : `npm run vercel-build`.
- **Cache** : 1 an pour `/_app/*` (fichiers versionnés), 30 jours pour `/assets/*`.
- **En-têtes de sécurité** et `cleanUrls`.

### Référencement
- **Indexation** : coupée par défaut. Pour la mise en ligne, cocher « Autoriser l'indexation » dans Réglages → Référencement, puis republier.
  - Coupée : `noindex` sur chaque page et `robots.txt` qui refuse tout.
  - Ouverte : `robots.txt` qui autorise tout et pointe vers `sitemap.xml`.
- **URL du site** (Réglages) : sert aux balises canonical, `og:url`, aux images de partage et au sitemap. Vide : l'adresse de production Vercel (`VERCEL_PROJECT_PRODUCTION_URL`).
- `robots.txt` et `sitemap.xml` sont générés au build (`content/vite-plugin.js`).

### Page 404
`404.html`, servie par Vercel pour toute adresse inconnue. Titre, texte et bouton : Réglages → Page 404.

### Protection par mot de passe
`middleware.js` (Routing Middleware Vercel) demande un identifiant et un mot de passe sur tout le site.
- **Interrupteur** : Réglages → Protection → « Protéger le site ». Pris en compte en une minute environ, sans redéploiement.
- **Identifiants** : variables d'environnement Vercel `BASIC_AUTH_USER` et `BASIC_AUTH_PASSWORD`, jamais dans le CMS. Sans elles, le site reste ouvert.
- Si Sanity ne répond pas, le middleware garde la dernière valeur connue ; au démarrage, il protège.

### Vidéo
Les vidéos ne sont pas stockées dans Sanity : le champ « Lien de la vidéo » pointe vers YouTube, Vimeo ou un fichier .mp4 hébergé ailleurs.
- Liens Dropbox, YouTube et Vimeo convertis automatiquement (`videoSrc` dans `content/render.js`).
- Un .mp4 est lu par le lecteur maison (`src/player.js`), avec l'« Image d'attente » de l'édition ; les autres liens dans une iframe.
- L'ancien champ « Vidéo importée » est masqué quand il est vide et n'est plus modifiable.

### Variables d'environnement (récapitulatif)
| Variable | Rôle |
| --- | --- |
| `SANITY_WRITE_TOKEN` | Formulaire : écriture des inscriptions (obligatoire pour le formulaire) |
| `RESEND_API_KEY`, `MAIL_FROM` | Formulaire : notifications par e-mail (facultatif) |
| `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD` | Protection par mot de passe |
| `SANITY_PROJECT_ID`, `SANITY_DATASET` | Autre projet ou dataset Sanity (facultatif) |

## Hero 3D
Reproduction du plateau réel (mur LED, pupitres, écrans sur pied, portiques, caméras PTZ), entièrement procédurale en three.js.
- La caméra suit légèrement le curseur.
- Éléments cliquables :
  - **mur LED** → best-of ;
  - **écrans / pupitres d'équipe** → intervenants ;
  - **pupitre central** → résumé de l'édition (ou troisième équipe, voir plus bas).
- Onglets **EDITION 2022 → 2026** : le plateau s'éteint, change de décor, puis se rallume en cascade.
- Trois décors (champ « Décor » de l'édition dans Sanity) :
  - `classic` (2026) : pupitres à moniteur encastré, écrans dessinés en code ;
  - `printed` (2025) : façades imprimées, visuels saisis dans l'édition, champs « Visuels du plateau » ;
  - `studio` (2022 à 2024, plateau de ces années-là) : pupitres gris ouverts avec seulement une télé en façade et des liserés LED, grands écrans sur pied derrière chaque équipe, tours de truss à lampe cuivrée, tubes LED, gril en truss aux projecteurs allumés, sol noir. Mur et grands écrans : visuel « anticorps » dessiné en code, remplacé par les champs « Mur LED », « Écran sur pied — gauche / droite » ; télés des pupitres : « #MICI CHALLENGE / Celltrion », remplacé par le champ « Télés des pupitres ».
- Édition à trois équipes (2022, 2023) : champ facultatif « Équipe centrale » (`teamC`), accepté seulement avec le décor `studio`. Elle prend le pupitre central (bouton « Les intervenants » au-dessus, liseré LED à sa couleur) ; le bouton « Résumé de l'édition » reste au sol devant et cadre le plateau entier. Sans équipe centrale, rien ne change.
- Repli sur le rendu statique si WebGL est indisponible.
- Performances :
  - three.js est chargé à part, après la page ;
  - rendu à la demande, arrêté hors écran ;
  - une seule boucle d'animation pour tout le site (`src/ticker.js`) : plateau et défilement Lenis s'y abonnent, et elle s'arrête quand plus rien ne bouge ;
  - ombres calculées une fois par décor ;
  - visuels d'une édition téléchargés à son affichage.
  - Taille utile des visuels : 1024 × 576 px pour télés et moniteurs, 2048 px de large pour mur et façades.

## Structure
- `index.html` : gabarit (hero fixe ; le reste vient des marqueurs `<!--@…-->`)
- `404.html` : page introuvable
- `middleware.js` : protection par mot de passe
- `AGENTS.md` : conventions du projet
- `content/` : requête, rendu HTML, plugin Vite, instantané des contenus
- `studio/` : Studio Sanity (schémas dans `studio/schemaTypes/`)
- `api/subscribe.js`, `api/register.js` : fonctions Vercel de la liste d’envoi et de l’inscription à une édition (`api/_shared.js` : outils communs)
- `src/stage3d.js`, `src/stage/` : scène three.js, textures d'écran, lecture des données d'édition
- `src/slider.js` : carrousels de la galerie
- `src/smooth.js` : défilement doux (Lenis), coupé si « réduire les animations »
- `src/ticker.js` : boucle d'animation partagée
- `studio/migrations/` : migrations de données Sanity
- `legal/*.html` : pages légales (texte statique, à faire valider par Celltrion ; bandeau, menu et pied de page viennent de Sanity)
- `public/assets/` : pictos SVG ; `teaser-*.svg` : logo, damier et biseaux du teaser 2027 (section « Édition à venir »)
- `design/` : sources hors site (police complète, visuel du formulaire d’inscription à importer dans Sanity)
- `scripts/` :
  - `content-pull.mjs` ;
  - `subset-font.sh` : sous-ensemble latin de la police.

## Galerie
- Les cartes sont choisies et ordonnées dans « Page d'accueil » → Galerie.
- Les filtres `edition` / `speaker` / `photo` dépendent du type de carte.
- Les cartes sont réparties en colonnes, en remplissant d'abord la plus courte.

### Carrousels
Une carte qui contient plusieurs images devient un carrousel.
- Il défile tout seul, en boucle. Le point actif se remplit pendant l'affichage, puis l'image suivante glisse.
- Durée : 4,5 s, à régler avec `data-interval`.
- Le défilement se met en pause :
  - au survol ou au focus ;
  - pendant un glisser ;
  - quand la carte sort de l'écran.
- Il est coupé si « réduire les animations » est activé.
- Navigation : glisser, flèches ←/→, clic sur un point.

## Police
« TT Fors » est encore la **version d'essai** : `design/fonts/TTForsVariableTrial.woff2`, sous-ensemble dans `src/fonts/`.
À remplacer par la version sous licence, puis relancer `scripts/subset-font.sh`.
Le teaser 2027 (« Édition à venir ») utilise **Archivo** et **Chivo Mono** (licence SIL OFL, paquets `@fontsource`, importés dans `src/main.js`).

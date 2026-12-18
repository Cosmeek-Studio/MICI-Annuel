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
      - « Édition à venir » : bandeau condensé de la prochaine édition (Figma « Piste B — Bandeau condensé », nœud `2422:458`) : compte à rebours sur fond jaune, annonce sur fond noir, infos pratiques et bouton vers le formulaire d'inscription. Étiquette, titre (deux lignes au plus), texte, bouton, libellé du compte à rebours, affiche des deux équipes et infos pratiques (3 au plus, avec la couleur du repère). Le champ « Jour J » sert au compte à rebours « J-… » : écrit au build, puis recalculé dans le navigateur au jour du visiteur (heure de Paris), il n'exige donc pas de republier chaque jour.
      - « Inscription à l'édition » : formulaire d'inscription (Figma « Section / Inscription édition », nœud `2422:621`), placé après la galerie. Étiquette, titre, texte, libellé et texte d'exemple de chaque champ, liste des spécialités, cases à cocher et mentions sur le traitement des données (texte enrichi : gras et liens typés), bouton et message de confirmation. Le visuel de gauche (affiche, infos pratiques, compte à rebours) reprend « Édition à venir » : rien à ressaisir.
      - « Étiquette en coréen » : l'étiquette s'affiche d'abord en coréen, puis se retourne vers l'arrière pour révéler le français quand la section apparaît. Laissé vide : étiquette fixe, en français. Pour l'instant, seule la section « Concept » l'utilise.
    - **Éditions** : thème, date, équipes (deux, plus une équipe centrale ou la modération au pupitre central), résumé, rappel des débats, best-of (lien vers une vidéo hébergée hors du CMS, image d'attente) et visuels du plateau.
    - **Intervenants** : nom, spécialité, ville, portrait par défaut (galerie) et **portraits par édition**.
      - Le portrait change d'une édition à l'autre pour suivre sa direction artistique. Le panneau « Les intervenants » d'une édition affiche celui de l'année, à défaut le portrait par défaut, sinon les initiales sur la couleur de l'équipe.
    - **Cartes de galerie**.
    - **Réglages** : bandeau, menu, référencement (URL du site, indexation, favicons), pied de page, page 404, protection par mot de passe.
    - **Inscriptions** : personnes inscrites par le formulaire « Inscription » (nom, prénom, spécialité, e-mail, code postal, téléphone, consentements ; lecture seule, suppression possible pour une demande d'effacement). Les plus anciennes, issues de la liste d'envoi, n'ont que l'adresse.
    - **Formulaire d'inscription** : adresses à prévenir à chaque nouvelle inscription.
- **Au build**, `content/vite-plugin.js` interroge Sanity (`content/query.js`, une seule requête GROQ) et remplace les marqueurs `<!--@…-->` de `index.html` par le HTML généré (`content/render.js`).
  - Les images sont servies par le CDN Sanity, recadrées selon le point d'intérêt choisi dans le Studio.
  - Elles sont déclinées en `srcset` au format WebP/AVIF automatique.
  - Les données de la scène 3D (éditions, équipes, visuels) sont injectées dans `<script id="stage-data">`.
- **Repli** : si Sanity ne répond pas, le build utilise `content/snapshot.json`.
  - Sur Vercel, `SANITY_STRICT=1` fait échouer le build plutôt que de publier un contenu périmé.
  - Penser à `npm run content:pull` de temps en temps pour garder l'instantané à jour.
- Variables facultatives : `SANITY_PROJECT_ID`, `SANITY_DATASET`.
- **Liens** : un seul type (`cta`, `studio/schemaTypes/primitives/link.ts`). L'éditeur choisit une section, une édition, une page légale, une URL ou une adresse e-mail ; le site calcule l'adresse (`linkHref` dans `content/render.js`).
  - Dans un texte enrichi (mentions du formulaire), un lien est une annotation `inlineLink` : la même cible que le bouton, sans libellé (le texte sélectionné en tient lieu), résolue par le même `linkHref`.
  - Un lien vers une édition (`#edition-2024`) ouvre le plateau sur cette année.
- **Pages partagées** : bandeau, menu et pied de page viennent des Réglages sur toutes les pages (accueil, pages légales, 404).

### Migrations (après chaque déploiement du Studio qui en apporte une)
Dans `studio/` :
```bash
npx sanity migration run typed-links --no-dry-run     # anciens liens « href » -> liens typés
npx sanity migration run site-defaults --no-dry-run   # menu, page 404, indexation et protection par défaut
npx sanity migration run cover-2027 --no-dry-run      # « Édition à venir » : annonce 2026 -> teaser 2027 (écrase la section)
npx sanity migration run signup-2027 --no-dry-run     # « Inscription » : liste d'envoi -> formulaire 2027 (écrase la section ; titre du bandeau sur deux lignes)
```
Sans `--no-dry-run`, la commande montre les changements sans rien écrire. Tant qu'elles n'ont pas tourné, le site lit encore les anciens liens et un menu par défaut ; tant que `signup-2027` n'a pas tourné, le formulaire d'inscription s'affiche sans libellés. La liste des spécialités posée par `signup-2027` est une proposition, à valider.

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

## Formulaire d'inscription
`api/subscribe.js` est une fonction Vercel (`POST /api/subscribe`).
- Champs obligatoires : nom, prénom, spécialité (une de la liste du Studio), e-mail, et les cases « professionnel de santé » et « mentions légales ». Code postal (5 chiffres) et téléphone (rappel par sms) sont facultatifs. Le navigateur (`src/main.js`) vérifie les mêmes règles avant l'envoi.
- Elle enregistre l'inscription dans Sanity (document `subscription`), puis prévient les destinataires saisis dans le Studio.
- **Données personnelles** : le dataset est en lecture publique. Les inscriptions et les réglages du formulaire ont donc un identifiant à point (`inscription.<uuid>`, `private.formSettings`) : Sanity ne les sert qu'avec un jeton.
- **Anti-spam** : champ piège invisible, délai minimal de saisie (2 s), 5 envois par adresse IP toutes les 10 minutes, doublons ignorés. Un robot reçoit une réponse « OK » sans que rien soit enregistré.
- **Variables d'environnement** (Vercel → Settings → Environment Variables ; en local, `.env.local`) :
  - `SANITY_WRITE_TOKEN` (obligatoire) : jeton Sanity « Editor » (sanity.io/manage → API → Tokens). Sans lui, le formulaire affiche une erreur.
  - `RESEND_API_KEY` et `MAIL_FROM` (facultatifs) : envoi des notifications par Resend, depuis une adresse d'un domaine vérifié chez Resend.
- En local, `npm run dev` sert aussi `/api/subscribe` (même fonction) ; `npm run preview` ne le sert pas.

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
  - **pupitre central** → résumé de l'édition (ou équipe centrale, voir plus bas).
- Onglets **EDITION 2022 → 2026** : le plateau s'éteint, change de décor, puis se rallume en cascade.
- Trois décors (champ « Décor » de l'édition dans Sanity) :
  - `classic` (2026) : pupitres à moniteur encastré, écrans dessinés en code ;
  - `printed` (2025) : façades imprimées, visuels saisis dans l'édition, champs « Visuels du plateau » ;
  - `studio` (2022 à 2024, plateau de ces années-là) : pupitres gris ouverts avec seulement une télé en façade et des liserés LED, grands écrans sur pied derrière chaque équipe, tours de truss à lampe cuivrée, tubes LED, gril en truss aux projecteurs allumés, sol noir. Mur et grands écrans : visuel « anticorps » dessiné en code, remplacé par les champs « Mur LED », « Écran sur pied — gauche / droite » ; télés des pupitres : « #MICI CHALLENGE / Celltrion », remplacé par le champ « Télés des pupitres » (les trois), ou pupitre par pupitre par « Télé du pupitre gauche / droit / central » (ex. visuel aux couleurs de chaque équipe).
- Équipe centrale : champ facultatif « Équipe centrale ou modération » (`teamC`), sur tous les décors. Troisième équipe de 2022 à 2024, modérateur en 2025 et 2026 (nom d'équipe « Modération »). Elle prend le pupitre central (bouton « Les intervenants » au-dessus ; en décor `studio`, liseré LED à sa couleur) ; le bouton « Résumé de l'édition » reste au sol devant et cadre le plateau entier. Sans intervenant, rien ne change.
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
- `api/subscribe.js` : fonction Vercel du formulaire d'inscription
- `src/stage3d.js`, `src/stage/` : scène three.js, textures d'écran, lecture des données d'édition
- `src/slider.js` : carrousels de la galerie
- `src/smooth.js` : défilement doux (Lenis), coupé si « réduire les animations »
- `src/ticker.js` : boucle d'animation partagée
- `studio/migrations/` : migrations de données Sanity
- `legal/*.html` : pages légales (texte statique, à faire valider par Celltrion ; bandeau, menu et pied de page viennent de Sanity)
- `public/assets/` : pictos SVG ; `teaser-*.svg` : logo, damier et biseaux du teaser 2027 (section « Édition à venir »)
- `design/` : sources hors site (police complète)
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

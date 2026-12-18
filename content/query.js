// Requête GROQ unique : tout le contenu de la page d'accueil en un aller-retour.
const IMG = `_type, alt, crop, hotspot, asset->{_id, url, metadata{dimensions{width, height}, palette{dominant{background}}}}`;
// Bouton (lien typé, studio/schemaTypes/primitives/link.ts) : la cible est résolue par linkHref (content/render.js).
const LINK = `label, kind, section, "editionYear": edition->year, legal, url, email, href`;
// Texte enrichi (studio/schemaTypes/primitives/rich-text.ts) : paragraphes, gras, liens typés.
const RICH = `_type, _key, style, children[]{ _type, text, marks }, markDefs[]{ _key, _type, kind, section, "editionYear": edition->year, legal, url, email }`;
const FIELD = `label, placeholder`;
const SPEAKER = `name, role, city, portrait{${IMG}}`;
// Intervenant d'une équipe : « photo » = son portrait pour cette édition, sinon son portrait par défaut.
// Résolu ici, pas dans le rendu. Dans le filtre, ^ = l'intervenant, ^.^ = l'équipe, ^.^.^ = l'édition.
const TEAM_SPEAKER = `name, role, city, "photo": coalesce(portraits[edition._ref == ^.^.^._id && defined(image.asset)][0].image, portrait){${IMG}}`;
const TEAM = `label, tag, color, speakers[]->{${TEAM_SPEAKER}}`;

export const QUERY = /* groq */ `{
  "settings": *[_id == "settings"][0]{
    ticker{ enabled, lead, dim, tail, cta{${LINK}} }, nav[]{ _key, ${LINK} },
    title, description, "shareImage": shareImage.asset->url, siteUrl, indexing, protect,
    "favicon": favicon.asset->url, "faviconDark": faviconDark.asset->url,
    company, address, phone, facebook, linkedin, legalCode,
    notFound{ title, text, cta{${LINK}} }
  },
  "home": *[_id == "home"][0]{
    "currentEdition": currentEdition->year,
    intro,
    concept{ pill, pillKo, title, text, sidePill, sidePillKo, sideText, photo{${IMG}}, sideImage{${IMG}} },
    cover{ pill, title, text, cta{${LINK}}, date, countdownLabel, matchLabel, teamA, versus, teamB, infos[]{ _key, label, value, marker } },
    experience{ pill, pillKo, title, text, items[]{ _key, label, labelKo, text, image{${IMG}} } },
    celltrion{ pill, pillKo, title, text, cta{${LINK}}, image{${IMG}} },
    signup{
      pill, pillKo, title, text, button, success, notice[]{${RICH}},
      fields{ lastName{${FIELD}}, firstName{${FIELD}}, specialty{${FIELD}}, specialties, email{${FIELD}}, postalCode{${FIELD}}, phone{${FIELD}}, phoneHint },
      consents{ hcp[]{${RICH}}, terms[]{${RICH}}, optOut[]{${RICH}} }
    },
    gallery[]->{ _id, categories, title, text, format, cta{${LINK}}, images[]{ _key, ${IMG} }, speaker->{${SPEAKER}} },
    faq{ pill, pillKo, items[]{ _key, question, answer }, image{${IMG}} }
  },
  "editions": *[_type == "edition" && defined(year)] | order(year asc){
    year, theme, lectern, date, time, summary, set, ledsRight, teaserUrl,
    "teaserFile": teaserFile.asset->url, teaserPoster{${IMG}},
    debates[]{ question, conclusion },
    teamA{${TEAM}}, teamB{${TEAM}}, teamC{${TEAM}},
    wall{${IMG}}, tvA{${IMG}}, tvB{${IMG}}, monitor{${IMG}}, deskA{${IMG}}, deskB{${IMG}}, lecternArt{${IMG}}, deskTV{${IMG}}, deskTVA{${IMG}}, deskTVB{${IMG}}, deskTVC{${IMG}}
  }
}`;

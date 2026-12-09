// Requête GROQ unique : tout le contenu de la page d'accueil en un aller-retour.
const IMG = `_type, alt, crop, hotspot, asset->{_id, url, metadata{dimensions{width, height}, palette{dominant{background}}}}`;
const SPEAKER = `name, role, city, portrait{${IMG}}`;
// Portraits par édition : le bon est choisi au rendu (content/render.js), selon l'année de l'édition.
const TEAM = `label, tag, color, speakers[]->{${SPEAKER}, portraits[]{ "year": edition->year, image{${IMG}} }}`;

export const QUERY = /* groq */ `{
  "settings": *[_id == "settings"][0]{ ticker, title, description, "shareImage": shareImage.asset->url, company, address, phone, facebook, linkedin, legalCode },
  "home": *[_id == "home"][0]{
    "currentEdition": currentEdition->year,
    intro,
    concept{ pill, title, titleKo, text, sidePill, sideText, photo{${IMG}}, sideImage{${IMG}} },
    cover,
    experience{ pill, title, titleKo, text, items[]{ _key, label, text, image{${IMG}} } },
    celltrion{ pill, title, titleKo, text, cta, image{${IMG}} },
    signup{ pill, title, titleKo, text, placeholder, button, success, image{${IMG}} },
    gallery[]->{ _id, categories, title, text, format, cta, images[]{ _key, ${IMG} }, speaker->{${SPEAKER}} },
    faq{ pill, items[]{ _key, question, answer }, image{${IMG}} }
  },
  "editions": *[_type == "edition" && defined(year)] | order(year asc){
    year, theme, lectern, date, time, summary, set, ledsRight, teaserUrl,
    "teaserFile": teaserFile.asset->url,
    debates[]{ question, conclusion },
    teamA{${TEAM}}, teamB{${TEAM}},
    wall{${IMG}}, tvA{${IMG}}, tvB{${IMG}}, monitor{${IMG}}, deskA{${IMG}}, deskB{${IMG}}, lecternArt{${IMG}}, deskTV{${IMG}}
  }
}`;

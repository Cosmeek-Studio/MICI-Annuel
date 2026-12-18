// Inscription à une édition (section « Inscription à l'édition » de la page d'accueil).
// Fonction Vercel : POST /api/register { lastName, firstName, specialty, email, postalCode, phone, consents, website, t }.
//
// - Le formulaire et ses règles viennent du Studio (Page d'accueil → Inscription à l'édition), relus ici à chaque envoi :
//   formulaire masqué = envois refusés ; spécialité hors liste ou case obligatoire non cochée = refus.
// - Enregistre l'inscription dans Sanity, sous un identifiant à point (« reservation.<uuid> ») : document privé,
//   lisible seulement avec un jeton. Le texte des cases à cocher, tel qu'affiché, est conservé avec la réponse.
// - Anti-spam : champ piège (website), délai minimal de saisie (t), limite par adresse IP, doublons ignorés
//   (même adresse pour la même édition).
// - Prévient par e-mail les destinataires saisis dans le Studio (« Formulaire d'inscription »), via Resend.
//
// Variables d'environnement : les mêmes que api/subscribe.js (SANITY_WRITE_TOKEN obligatoire, RESEND_API_KEY et MAIL_FROM facultatifs).

import { randomUUID } from 'node:crypto';
import { EMAIL, json, readRequest, isBot, query, create, notify } from './_shared.js';

const CONFIG = `*[_id == "home"][0].registration{
  enabled, event, specialties,
  consents[]{ _key, required, "text": pt::text(text) }
}`;

const NAME = /^\p{L}[\p{L}\p{M} '’.-]*$/u;
const str = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max + 1);

/** Champs saisis, normalisés, et la liste des champs invalides. */
function check(body, cfg) {
  const v = {
    lastName: str(body.lastName, 80),
    firstName: str(body.firstName, 80),
    specialty: str(body.specialty, 60),
    email: str(body.email, 254).toLowerCase(),
    postalCode: str(body.postalCode, 10).replace(/\s/g, ''),
    phone: str(body.phone, 30).replace(/[\s.()-]/g, ''),
  };
  const bad = [];
  if (!v.lastName || v.lastName.length > 80 || !NAME.test(v.lastName)) bad.push('lastName');
  if (!v.firstName || v.firstName.length > 80 || !NAME.test(v.firstName)) bad.push('firstName');
  if (!(cfg.specialties || []).includes(v.specialty)) bad.push('specialty');
  if (v.email.length > 254 || !EMAIL.test(v.email)) bad.push('email');
  if (v.postalCode && !/^\d{5}$/.test(v.postalCode)) bad.push('postalCode');
  if (v.phone && !/^\+?\d{9,15}$/.test(v.phone)) bad.push('phone');
  const checked = new Set(Array.isArray(body.consents) ? body.consents.map(String) : []);
  const consents = (cfg.consents || []).map((c) => ({ _key: c._key, _type: 'consent', text: c.text, checked: checked.has(c._key) }));
  (cfg.consents || []).forEach((c) => { if (c.required && !checked.has(c._key)) bad.push(`consent:${c._key}`); });
  return { v, consents, bad };
}

export async function POST(request) {
  const { body, error } = await readRequest(request, { scope: 'register', maxBytes: 4000 });
  if (error) return error;

  // Robot probable : on répond comme si tout allait bien, sans rien enregistrer.
  if (isBot(body)) return json({ ok: true });

  const token = process.env.SANITY_WRITE_TOKEN;
  if (!token) {
    console.error('register : SANITY_WRITE_TOKEN manquant');
    return json({ error: 'server' }, 503);
  }

  let cfg;
  try {
    cfg = await query(token, CONFIG);
  } catch (err) {
    console.error('register, lecture du formulaire :', err.message);
    return json({ error: 'server' }, 502);
  }
  if (!cfg?.enabled || !cfg.event) return json({ error: 'closed' }, 409);

  const { v, consents, bad } = check(body, cfg);
  if (bad.length) return json({ error: 'fields', fields: bad }, 400);

  try {
    // Déjà inscrit à cette édition : même réponse, rien de nouveau (on ne révèle pas qui est inscrit).
    const dup = await query(token, `count(*[_type == "registration" && event == $event && email == $email]) > 0`, { event: cfg.event, email: v.email });
    if (dup) return json({ ok: true });
    await create(token, {
      _id: `reservation.${randomUUID()}`, // identifiant à point = document privé
      _type: 'registration',
      event: cfg.event,
      ...v,
      postalCode: v.postalCode || undefined,
      phone: v.phone || undefined,
      consents,
      registeredAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('register :', err.message);
    return json({ error: 'server' }, 502);
  }

  // L'inscription est enregistrée : un échec de notification ne doit pas la faire paraître ratée.
  try {
    await notify(token, {
      subject: `Nouvelle inscription — ${cfg.event}`,
      text: `Nouvelle inscription au ${cfg.event} :\n\n${v.lastName.toUpperCase()} ${v.firstName} (${v.specialty})\n\nToutes les inscriptions sont dans le Studio Sanity, rubrique « Inscriptions aux éditions ».`,
    });
  } catch (err) { console.error('register, notification :', err.message); }
  return json({ ok: true });
}

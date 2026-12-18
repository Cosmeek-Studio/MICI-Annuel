// Inscription à la liste d'envoi (bloc « Inscription » de la page d'accueil).
// Fonction Vercel : POST /api/subscribe { email, website, t }.
//
// - Enregistre l'adresse dans Sanity, sous un identifiant à point (« inscription.<uuid> ») :
//   le dataset est en lecture publique, mais ces documents ne sont lisibles qu'avec un jeton.
// - Anti-spam : champ piège (website), délai minimal de saisie (t), limite par adresse IP, doublons ignorés.
// - Prévient par e-mail les destinataires saisis dans le Studio (« Formulaire d'inscription »), via Resend.
//
// Variables d'environnement (Vercel → Settings → Environment Variables) :
//   SANITY_WRITE_TOKEN  jeton Sanity « Editor » (obligatoire)
//   RESEND_API_KEY      clé Resend (facultative : sans elle, pas de notification)
//   MAIL_FROM           expéditeur vérifié chez Resend, ex. « MICI Challenge <inscription@mici-challenge.fr> »

import { randomUUID } from 'node:crypto';
import { EMAIL, json, readRequest, isBot, query, create, notify } from './_shared.js';

export async function POST(request) {
  const { body, error } = await readRequest(request, { scope: 'subscribe', maxBytes: 2000 });
  if (error) return error;

  // Robot probable : on répond comme si tout allait bien, sans rien enregistrer.
  if (isBot(body)) return json({ ok: true });

  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return json({ error: 'email' }, 400);

  const token = process.env.SANITY_WRITE_TOKEN;
  if (!token) {
    console.error('subscribe : SANITY_WRITE_TOKEN manquant');
    return json({ error: 'server' }, 503);
  }

  try {
    // Déjà inscrit : même réponse, rien de nouveau (on ne révèle pas qui est inscrit).
    if (await query(token, `count(*[_type == "subscription" && email == $email]) > 0`, { email })) return json({ ok: true });
    await create(token, {
      _id: `inscription.${randomUUID()}`, // identifiant à point = document privé
      _type: 'subscription',
      email,
      subscribedAt: new Date().toISOString(),
      source: 'Site — bloc Inscription',
    });
  } catch (err) {
    console.error('subscribe :', err.message);
    return json({ error: 'server' }, 502);
  }

  // L'inscription est enregistrée : un échec de notification ne doit pas la faire paraître ratée.
  try {
    await notify(token, {
      subject: 'Nouvelle inscription — MICI Challenge',
      text: `Nouvelle inscription à la liste d'envoi du MICI Challenge :\n\n${email}\n\nToutes les inscriptions sont dans le Studio Sanity, rubrique « Liste d’envoi ».`,
    });
  } catch (err) { console.error('subscribe, notification :', err.message); }
  return json({ ok: true });
}

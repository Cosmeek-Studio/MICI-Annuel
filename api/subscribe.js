// Inscription à l'édition annoncée (formulaire « Inscription » de la page d'accueil).
// Fonction Vercel : POST /api/subscribe
//   { lastName, firstName, specialty, email, postalCode?, phone?, hcp, terms, optOut?, website, t }
//
// - Champs obligatoires : nom, prénom, spécialité (une de la liste du Studio), e-mail, et les deux cases
//   « professionnel de santé » et « mentions légales ». Code postal et téléphone (rappel par sms) sont facultatifs.
// - Enregistre l'inscription dans Sanity, sous un identifiant à point (« inscription.<uuid> ») :
//   le dataset est en lecture publique, mais ces documents ne sont lisibles qu'avec un jeton.
// - Anti-spam : champ piège (website), délai minimal de saisie (t), limite par adresse IP, doublons ignorés.
// - Prévient par e-mail les destinataires saisis dans le Studio (« Formulaire d'inscription »), via Resend.
//
// Variables d'environnement (Vercel → Settings → Environment Variables) :
//   SANITY_WRITE_TOKEN  jeton Sanity « Editor » (obligatoire)
//   RESEND_API_KEY      clé Resend (facultative : sans elle, pas de notification)
//   MAIL_FROM           expéditeur vérifié chez Resend, ex. « MICI Challenge <inscription@mici-challenge.fr> »

import { randomUUID } from 'node:crypto';

const PROJECT = process.env.SANITY_PROJECT_ID || '1lwqjv2v';
const DATASET = process.env.SANITY_DATASET || 'production';
const API = `https://${PROJECT}.api.sanity.io/v2025-02-19/data`;
export const SETTINGS_ID = 'private.formSettings';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const POSTAL = /^\d{5}$/;
const PHONE = /^(?:0[1-9]\d{8}|\+[1-9]\d{7,14})$/; // 06 12 34 56 78, +33 6 12 34 56 78…
const MIN_FILL_MS = 2000; // un humain met plus de 2 s à remplir le formulaire
const RATE = { max: 5, windowMs: 10 * 60 * 1000 }; // 5 envois / 10 min / IP (par instance)
const hits = new Map();

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear(); // la mémoire de l'instance reste bornée
  return recent.length > RATE.max;
}

async function sanity(path, token, init = {}) {
  const res = await fetch(`${API}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Sanity ${res.status} : ${await res.text()}`);
  return res.json();
}
const query = (token, q, params = {}) => {
  const p = Object.entries(params).map(([k, v]) => `&$${k}=${encodeURIComponent(JSON.stringify(v))}`).join('');
  return sanity(`query/${DATASET}?query=${encodeURIComponent(q)}${p}&perspective=published`, token).then((r) => r.result);
};

const yes = (b) => (b ? 'oui' : 'non');
async function notify(token, r) {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return;
  const s = await query(token, `*[_id == $id][0]{ notifyEmails }`, { id: SETTINGS_ID });
  const to = (s?.notifyEmails || []).filter((e) => EMAIL.test(e || ''));
  if (!to.length) return;
  const lines = [
    `${r.firstName} ${r.lastName}`,
    `Spécialité : ${r.specialty}`,
    `E-mail : ${r.email}`,
    r.postalCode && `Code postal : ${r.postalCode}`,
    r.phone && `Téléphone (rappel par sms) : ${r.phone}`,
    `Refuse les communications électroniques : ${yes(r.optOut)}`,
  ].filter(Boolean);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from, to,
      subject: 'Nouvelle inscription — MICI Challenge',
      text: `Nouvelle inscription au MICI Challenge :\n\n${lines.join('\n')}\n\nToutes les inscriptions sont dans le Studio Sanity, rubrique « Inscriptions ».`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status} : ${await res.text()}`);
}

/** Texte saisi : espaces superflus retirés, longueur bornée (null si vide ou trop long) */
const field = (v, max = 80) => {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim();
  return t && t.length <= max ? t : null;
};

/** Champs reçus -> inscription, ou liste des champs invalides */
function parse(body) {
  const r = {
    lastName: field(body.lastName),
    firstName: field(body.firstName),
    specialty: field(body.specialty),
    email: String(body.email || '').trim().toLowerCase(),
    postalCode: String(body.postalCode || '').replace(/\s/g, ''),
    phone: String(body.phone || '').replace(/[\s.\-()]/g, '').replace(/^00/, '+'),
    hcpDeclared: body.hcp === true,
    termsAccepted: body.terms === true,
    optOut: body.optOut === true,
  };
  const bad = [];
  if (!r.lastName) bad.push('lastName');
  if (!r.firstName) bad.push('firstName');
  if (!r.specialty) bad.push('specialty');
  if (r.email.length > 254 || !EMAIL.test(r.email)) bad.push('email');
  if (r.postalCode && !POSTAL.test(r.postalCode)) bad.push('postalCode');
  if (r.phone && !PHONE.test(r.phone)) bad.push('phone');
  if (!r.hcpDeclared) bad.push('hcp');
  if (!r.termsAccepted) bad.push('terms');
  return { r, bad };
}

export async function POST(request) {
  // Même origine uniquement (le formulaire du site)
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const originHost = (() => { try { return new URL(origin).host; } catch { return null; } })();
  if (origin && host && originHost !== host) return json({ error: 'origin' }, 403);

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (limited(ip)) return json({ error: 'rate' }, 429);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 4000) return json({ error: 'invalid' }, 400);
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  // Robot probable : on répond comme si tout allait bien, sans rien enregistrer.
  if (body.website || !(Number(body.t) >= MIN_FILL_MS)) return json({ ok: true });

  const { r, bad } = parse(body);
  if (bad.length) return json({ error: 'fields', fields: bad }, 400);

  const token = process.env.SANITY_WRITE_TOKEN;
  if (!token) {
    console.error('subscribe : SANITY_WRITE_TOKEN manquant');
    return json({ error: 'server' }, 503);
  }

  try {
    // Spécialité : une de la liste saisie dans le Studio (tant que la liste est renseignée).
    const specialties = await query(token, `*[_id == "home"][0].signup.fields.specialties`);
    if (specialties?.length && !specialties.includes(r.specialty)) return json({ error: 'fields', fields: ['specialty'] }, 400);
    // Déjà inscrit : même réponse, rien de nouveau (on ne révèle pas qui est inscrit).
    if (await query(token, `count(*[_type == "subscription" && email == $email]) > 0`, { email: r.email })) return json({ ok: true });
    await sanity(`mutate/${DATASET}`, token, {
      method: 'POST',
      body: JSON.stringify({
        mutations: [{ create: {
          _id: `inscription.${randomUUID()}`, // identifiant à point = document privé
          _type: 'subscription',
          ...r,
          postalCode: r.postalCode || undefined,
          phone: r.phone || undefined,
          subscribedAt: new Date().toISOString(),
          source: 'Site — formulaire Inscription',
        } }],
      }),
    });
  } catch (err) {
    console.error('subscribe :', err.message);
    return json({ error: 'server' }, 502);
  }

  // L'inscription est enregistrée : un échec de notification ne doit pas la faire paraître ratée.
  try { await notify(token, r); } catch (err) { console.error('subscribe, notification :', err.message); }
  return json({ ok: true });
}

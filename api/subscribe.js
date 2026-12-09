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

const PROJECT = process.env.SANITY_PROJECT_ID || '1lwqjv2v';
const DATASET = process.env.SANITY_DATASET || 'production';
const API = `https://${PROJECT}.api.sanity.io/v2025-02-19/data`;
export const SETTINGS_ID = 'private.formSettings';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_FILL_MS = 2000; // un humain met plus de 2 s à saisir une adresse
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

async function notify(token, email) {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return;
  const s = await query(token, `*[_id == $id][0]{ notifyEmails }`, { id: SETTINGS_ID });
  const to = (s?.notifyEmails || []).filter((e) => EMAIL.test(e || ''));
  if (!to.length) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from, to,
      subject: 'Nouvelle inscription — MICI Challenge',
      text: `Nouvelle inscription à la liste d'envoi du MICI Challenge :\n\n${email}\n\nToutes les inscriptions sont dans le Studio Sanity, rubrique « Inscriptions ».`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status} : ${await res.text()}`);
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
    if (raw.length > 2000) return json({ error: 'invalid' }, 400);
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid' }, 400);
  }

  // Robot probable : on répond comme si tout allait bien, sans rien enregistrer.
  if (body.website || !(Number(body.t) >= MIN_FILL_MS)) return json({ ok: true });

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
    await sanity(`mutate/${DATASET}`, token, {
      method: 'POST',
      body: JSON.stringify({
        mutations: [{ create: {
          _id: `inscription.${randomUUID()}`, // identifiant à point = document privé
          _type: 'subscription',
          email,
          subscribedAt: new Date().toISOString(),
          source: 'Site — bloc Inscription',
        } }],
      }),
    });
  } catch (err) {
    console.error('subscribe :', err.message);
    return json({ error: 'server' }, 502);
  }

  // L'inscription est enregistrée : un échec de notification ne doit pas la faire paraître ratée.
  try { await notify(token, email); } catch (err) { console.error('subscribe, notification :', err.message); }
  return json({ ok: true });
}

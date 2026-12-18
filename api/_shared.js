// Outils communs aux fonctions des formulaires (api/subscribe.js, api/register.js).
// Le « _ » en tête du nom : Vercel n'en fait pas une route.

export const PROJECT = process.env.SANITY_PROJECT_ID || '1lwqjv2v';
export const DATASET = process.env.SANITY_DATASET || 'production';
const API = `https://${PROJECT}.api.sanity.io/v2025-02-19/data`;
/** Réglages des formulaires (destinataires des notifications) : document privé */
export const SETTINGS_ID = 'private.formSettings';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_FILL_MS = 2000; // un humain met plus de 2 s à remplir un formulaire
const RATE = { max: 5, windowMs: 10 * 60 * 1000 }; // 5 envois / 10 min / IP (par instance)
const hits = new Map();

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * Contrôles communs avant lecture du corps : même origine, limite d'envois par IP, taille et JSON valide.
 * Renvoie { body } ou { error: Response }.
 */
export async function readRequest(request, { scope, maxBytes }) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const originHost = (() => { try { return new URL(origin).host; } catch { return null; } })();
  if (origin && host && originHost !== host) return { error: json({ error: 'origin' }, 403) };

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (limited(`${scope}:${ip}`)) return { error: json({ error: 'rate' }, 429) };

  try {
    const raw = await request.text();
    if (raw.length > maxBytes) return { error: json({ error: 'invalid' }, 400) };
    const body = JSON.parse(raw);
    if (!body || typeof body !== 'object') return { error: json({ error: 'invalid' }, 400) };
    return { body };
  } catch {
    return { error: json({ error: 'invalid' }, 400) };
  }
}

/** Robot probable : champ piège rempli ou formulaire envoyé trop vite. */
export const isBot = (body) => !!body.website || !(Number(body.t) >= MIN_FILL_MS);

function limited(key) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear(); // la mémoire de l'instance reste bornée
  return recent.length > RATE.max;
}

export async function sanity(path, token, init = {}) {
  const res = await fetch(`${API}/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Sanity ${res.status} : ${await res.text()}`);
  return res.json();
}

export const query = (token, q, params = {}) => {
  const p = Object.entries(params).map(([k, v]) => `&$${k}=${encodeURIComponent(JSON.stringify(v))}`).join('');
  return sanity(`query/${DATASET}?query=${encodeURIComponent(q)}${p}&perspective=published`, token).then((r) => r.result);
};

export const create = (token, doc) =>
  sanity(`mutate/${DATASET}`, token, { method: 'POST', body: JSON.stringify({ mutations: [{ create: doc }] }) });

/** Prévient les destinataires saisis dans le Studio (« Formulaire d'inscription »), via Resend. Sans clé : rien. */
export async function notify(token, { subject, text }) {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return;
  const s = await query(token, `*[_id == $id][0]{ notifyEmails }`, { id: SETTINGS_ID });
  const to = (s?.notifyEmails || []).filter((e) => EMAIL.test(e || ''));
  if (!to.length) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to, subject, text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status} : ${await res.text()}`);
}

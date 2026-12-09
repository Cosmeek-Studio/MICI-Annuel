// Protection par mot de passe (Basic Auth) du site entier.
//
// Interrupteur : champ « Protéger le site » des Réglages Sanity (settings.protect).
// Identifiants : variables d'environnement Vercel, jamais dans le CMS.
//   BASIC_AUTH_USER
//   BASIC_AUTH_PASSWORD
// Sans ces deux variables, le site reste ouvert même si l'interrupteur est activé.
//
// La valeur de l'interrupteur est gardée 60 s en mémoire : une bascule dans le
// Studio prend effet en une minute environ, sans redéploiement.

import { next } from '@vercel/functions';

const PROJECT = process.env.SANITY_PROJECT_ID || '1lwqjv2v';
const DATASET = process.env.SANITY_DATASET || 'production';
const TTL = 60_000;
const QUERY = encodeURIComponent('*[_id == "settings"][0].protect');
const URL_PROTECT = `https://${PROJECT}.apicdn.sanity.io/v2024-01-01/data/query/${DATASET}?query=${QUERY}`;

let cache = { value: null, at: 0 };

async function isProtected() {
  if (cache.value !== null && Date.now() - cache.at < TTL) return cache.value;
  try {
    const res = await fetch(URL_PROTECT, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`Sanity ${res.status}`);
    const { result } = await res.json();
    cache = { value: result === true, at: Date.now() };
  } catch (err) {
    console.error('middleware : lecture de settings.protect impossible', err);
    // Sans réponse, on garde la dernière valeur connue ; à défaut on protège.
    if (cache.value === null) return true;
  }
  return cache.value;
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(request, user, password) {
  const header = request.headers.get('authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) return false;
  let decoded = '';
  try { decoded = atob(encoded); } catch { return false; }
  const i = decoded.indexOf(':');
  if (i < 0) return false;
  return safeEqual(decoded.slice(0, i), user) && safeEqual(decoded.slice(i + 1), password);
}

export const config = {
  // Tout le site, y compris /api ; les navigateurs renvoient l'en-tête une fois connectés.
  matcher: '/:path*',
};

export default async function middleware(request) {
  const user = process.env.BASIC_AUTH_USER;
  const password = process.env.BASIC_AUTH_PASSWORD;
  if (!user || !password) return next();
  if (!(await isProtected())) return next();
  if (authorized(request, user, password)) return next();
  return new Response('Accès protégé', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="MICI Annuel", charset="UTF-8"',
      'Cache-Control': 'no-store',
    },
  });
}

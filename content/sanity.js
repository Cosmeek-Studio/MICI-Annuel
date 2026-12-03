// Lecture du contenu publié dans Sanity, au build (et à chaque page servie en développement).
// Le dataset est public : aucune clé n'est nécessaire pour lire le contenu publié.
import { readFile, writeFile } from 'node:fs/promises';
import { QUERY } from './query.js';

export const SANITY = {
  projectId: process.env.SANITY_PROJECT_ID || '1lwqjv2v',
  dataset: process.env.SANITY_DATASET || 'production',
  apiVersion: '2025-02-19',
};
const SNAPSHOT = new URL('./snapshot.json', import.meta.url);

/** Contenu frais depuis l'API (pas le CDN : un build lancé juste après une publication la voit). */
export async function fetchContent() {
  const { projectId, dataset, apiVersion } = SANITY;
  const url = `https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${dataset}?query=${encodeURIComponent(QUERY)}&perspective=published`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Sanity ${res.status} : ${await res.text()}`);
  const { result } = await res.json();
  if (!result?.home) throw new Error('Sanity : document « home » introuvable');
  return result;
}

/** Contenu Sanity, ou à défaut la dernière copie locale (content/snapshot.json) pour travailler hors ligne. */
export async function loadContent({ strict = false } = {}) {
  try {
    return await fetchContent();
  } catch (err) {
    if (strict) throw err;
    console.warn(`\n⚠  Contenu Sanity indisponible (${err.message}) : utilisation de content/snapshot.json\n`);
    return JSON.parse(await readFile(SNAPSHOT, 'utf8'));
  }
}

export const saveSnapshot = (content) => writeFile(SNAPSHOT, JSON.stringify(content, null, 2) + '\n');

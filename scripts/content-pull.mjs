// Copie locale du contenu Sanity publié (content/snapshot.json), utilisée hors ligne si l'API est injoignable.
//   npm run content:pull
import { fetchContent, saveSnapshot } from '../content/sanity.js';
await saveSnapshot(await fetchContent());
console.log('content/snapshot.json mis à jour');

#!/usr/bin/env node
// Crée lieux/<nom>/ à partir du modèle de la skill : node outils/nouveau.mjs <nom> --titre "…" [--sous-titre "…"]
//   [--cartouche "…"] [--lieu "…"] [--devise "…"]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [nom, ...rest] = process.argv.slice(2);
if (!nom || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(nom)) {
  console.error('usage : node outils/nouveau.mjs <nom-en-kebab-case> --titre "…" [--sous-titre "…"] [--cartouche "…"] [--lieu "…"] [--devise "…"]');
  process.exit(1);
}
const opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, '')] = rest[i + 1] ?? '';
const titre = opt.titre || nom;
const V = {
  __TITRE__: titre,
  __SOUS_TITRE__: opt['sous-titre'] || 'carte mécanique',
  __CARTOUCHE__: (opt.cartouche || titre).toUpperCase(),
  __LIEU__: opt.lieu || titre,
  __DEVISE__: (opt.devise || titre).toUpperCase().replace(/\s+/g, ' · '),
};
const dir = join(ROOT, 'lieux', nom);
if (existsSync(join(dir, 'scene.js'))) { console.error(`lieux/${nom}/scene.js existe déjà : rien n'est écrasé.`); process.exit(1); }
mkdirSync(dir, { recursive: true });
for (const f of ['index.html', 'scene.js']) {
  let s = readFileSync(join(ROOT, 'skill', 'template', f), 'utf8');
  for (const [k, v] of Object.entries(V)) s = s.split(k).join(v);
  writeFileSync(join(dir, f), s);
}
console.log(`lieux/${nom}/ créé (index.html, scene.js).\n  npm run serve -- ${nom}    puis http://localhost:8790/lieux/${nom}/\n  npm run sheet -- ${nom}`);

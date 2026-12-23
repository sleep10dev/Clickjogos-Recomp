#!/usr/bin/env node
/**
 * Gera `dist/data/controls.json`: quais jogos dependem de teclado e com qual
 * perfil de controles na tela.
 *
 * A classificação vive em `app/src/core/controls.js` (mesmo módulo usado pela
 * interface e pelos testes). Este script só itera o catálogo e grava o mapa.
 *
 * Uso: node tools/build-controls.mjs [--quiet]
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyGame, buildProfile } from '../app/src/core/controls.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const CATALOG = path.join(DIST, 'data', 'catalog.json');
const OUT = path.join(DIST, 'data', 'controls.json');
const quiet = process.argv.includes('--quiet');

async function main() {
  let catalog;
  try {
    catalog = JSON.parse(await fs.readFile(CATALOG, 'utf8'));
  } catch {
    console.error(`Catálogo não encontrado em ${path.relative(ROOT, CATALOG)}. Rode "vite build" antes.`);
    process.exitCode = 1;
    return;
  }

  const games = catalog.games || [];
  const map = {};
  const stats = { documented: 0, suggested: 0, layouts: {}, keys: {} };

  for (const game of games) {
    const result = classifyGame(game);
    if (!result) continue;
    const profile = buildProfile(result.keys);
    map[game.id] = { keys: result.keys, confidence: result.confidence, layout: profile.layout };
    stats[result.confidence] += 1;
    stats.layouts[profile.layout] = (stats.layouts[profile.layout] || 0) + 1;
    for (const key of result.keys) stats.keys[key] = (stats.keys[key] || 0) + 1;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'tools/build-controls.mjs',
    totals: {
      games: games.length,
      withControls: Object.keys(map).length,
      documented: stats.documented,
      suggested: stats.suggested,
    },
    layouts: stats.layouts,
    games: map,
  };

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(payload));

  if (!quiet) {
    console.log(`› Controles: ${payload.totals.withControls} de ${games.length} jogos`);
    console.log(`  documentados: ${stats.documented} · sugeridos: ${stats.suggested}`);
    console.log(`  layouts: ${Object.entries(stats.layouts).map(([id, n]) => `${id}=${n}`).join(' · ') || '—'}`);
    console.log(`  → ${path.relative(ROOT, OUT)} (${(JSON.stringify(payload).length / 1024).toFixed(0)} KB)`);
  }
}

main().catch((error) => {
  console.error('[controls] falhou:', error);
  process.exitCode = 1;
});

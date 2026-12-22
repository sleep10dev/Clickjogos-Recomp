#!/usr/bin/env node
/**
 * Varre a pasta games/ e gera app/public/data/local-games.json.
 *
 * Convenção de pacote (uma pasta por jogo):
 *
 *   games/<categoria>/<slug>/index.html        → jogo HTML5
 *   games/<categoria>/<slug>/jogo.swf          → jogo Flash (executado pelo Ruffle)
 *   games/<categoria>/<slug>/game.json         → metadados opcionais
 *
 * O identificador é <categoria>/<slug>, igual ao da ficha no catálogo, o que
 * permite que o jogo passe a abrir offline sem editar nenhum outro arquivo.
 *
 * Metadados reconhecidos em game.json (todos opcionais):
 *   { "title", "category", "description", "thumbnail", "format": "html5|flash|unity",
 *     "entry": "index.html", "credits", "source", "license" }
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// --dir / --out permitem validar uma pasta qualquer (usado pelos testes).
const cliDir = process.argv.find((arg) => arg.startsWith('--dir='));
const cliOut = process.argv.find((arg) => arg.startsWith('--out='));
const GAMES_DIR = cliDir ? path.resolve(cliDir.split('=')[1]) : path.join(ROOT, 'games');
const OUT = cliOut ? path.resolve(cliOut.split('=')[1]) : path.join(ROOT, 'app', 'public', 'data', 'local-games.json');

const SKIP = new Set(['node_modules', '.git']);

async function walk(dir, depth = 0, acc = []) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || SKIP.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    acc.push({ full, depth: depth + 1, name: entry.name });
    await walk(full, depth + 1, acc);
  }
  return acc;
}

async function dirStats(dir) {
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    const entries = await fs.readdir(current, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else {
        const stat = await fs.stat(full).catch(() => null);
        if (stat) {
          files += 1;
          bytes += stat.size;
        }
      }
    }
  }
  return { files, bytes };
}

function detectFormat(dirFiles, meta) {
  if (meta?.format) return meta.format;
  const lower = dirFiles.map((file) => file.toLowerCase());
  if (lower.some((file) => file.endsWith('.swf'))) return 'flash';
  if (lower.some((file) => file.endsWith('.unityweb') || file.endsWith('.wasm') && lower.some((f) => f.includes('build')))) return 'unity';
  return 'html5';
}

function pickEntry(dirFiles, meta) {
  if (meta?.entry) return meta.entry;
  const lower = dirFiles.map((file) => ({ file, low: file.toLowerCase() }));
  const html = lower.find((item) => item.low === 'index.html') || lower.find((item) => item.low.endsWith('.html'));
  if (html) return html.file;
  const swf = lower.find((item) => item.low.endsWith('.swf'));
  return swf ? swf.file : null;
}

async function main() {
  const games = {};
  const warnings = [];

  const dirs = await walk(GAMES_DIR);
  if (!dirs.length) console.log(`  (nenhuma pasta em ${path.relative(ROOT, GAMES_DIR) || GAMES_DIR})`);
  for (const { full, depth } of dirs) {
    let files;
    try {
      files = await fs.readdir(full);
    } catch {
      continue;
    }
    const metaEntry = files.find((file) => file.toLowerCase() === 'game.json');
    let meta = null;
    if (metaEntry) {
      try {
        meta = JSON.parse(await fs.readFile(path.join(full, metaEntry), 'utf8'));
      } catch (error) {
        warnings.push(`${path.relative(ROOT, full)}: game.json inválido (${error.message})`);
      }
    }

    const entry = pickEntry(files, meta);
    const rel = path.relative(GAMES_DIR, full).split(path.sep).join('/');
    const parts = rel.split('/');
    if (!entry) continue;
    if (parts.length < 2) {
      warnings.push(`${rel}: pacote na raiz de games/ ignorado (use games/<categoria>/<slug>/)`);
      continue;
    }

    const id = `${parts[0]}/${parts.slice(1).join('/')}`;
    const format = detectFormat(files, meta);
    const stats = await dirStats(full);
    games[id] = {
      id,
      path: `${rel}/${entry}`.replace(/\/+/g, '/'),
      entry,
      format,
      files: stats.files,
      bytes: stats.bytes,
      title: meta?.title || null,
      category: meta?.category || parts[0],
      description: meta?.description || null,
      thumbnail: meta?.thumbnail || null,
      credits: meta?.credits || null,
      license: meta?.license || null,
      source: meta?.source || meta?.sourceUrl || null,
      addedAt: new Date().toISOString(),
    };
  }

  await fs.mkdir(path.dirname(OUT), { recursive: true });
  await fs.writeFile(
    OUT,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        gamesDir: 'games/',
        count: Object.keys(games).length,
        warnings,
        games,
      },
      null,
      1,
    ),
  );

  console.log(`› ${Object.keys(games).length} pacote(s) local(is) registrado(s) em local-games.json`);
  for (const warning of warnings.slice(0, 10)) console.log(`  aviso: ${warning}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

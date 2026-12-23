#!/usr/bin/env node
/**
 * Copia os recursos do espelho para dist/mirror, montando um pacote autônomo
 * que funciona sem o diretório original (necessário para Electron e Android).
 *
 * Nada do espelho é alterado: a cópia é somente leitura a partir da origem.
 *
 * Uso:
 *   node tools/prepare-assets.mjs            # capas + marcas + next-img
 *   node tools/prepare-assets.mjs --quick    # só marcas e next-img (dev)
 *   node tools/prepare-assets.mjs --with-games   # inclui a pasta games/
 *   node tools/prepare-assets.mjs --no-ruffle     # não copia o Ruffle
 */
import { promises as fs } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const MIRROR = path.join(DIST, 'mirror');

const args = new Set(process.argv.slice(2));
const QUICK = args.has('--quick');
const WITH_GAMES = args.has('--with-games');
const WITH_RUFFLE = !args.has('--no-ruffle');
const SKIP_THUMBS = args.has('--skip-thumbs') || QUICK;

let copied = 0;
let skipped = 0;
let bytes = 0;
const missing = [];

async function copyFile(relative, { required = false } = {}) {
  const clean = relative.replace(/^\/+/, '');
  const from = path.join(ROOT, clean);
  const to = path.join(MIRROR, clean);
  try {
    const [srcStat, dstStat] = await Promise.all([fs.stat(from), fs.stat(to).catch(() => null)]);
    if (dstStat && dstStat.size === srcStat.size && dstStat.mtimeMs >= srcStat.mtimeMs) {
      skipped += 1;
      return;
    }
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.copyFile(from, to);
    copied += 1;
    bytes += srcStat.size;
  } catch (error) {
    if (required) throw error;
    missing.push(clean);
  }
}

async function copyTree(relativeFrom, relativeTo = relativeFrom, filter = () => true) {
  const from = path.join(ROOT, relativeFrom);
  let entries;
  try {
    entries = await fs.readdir(from, { withFileTypes: true });
  } catch {
    return 0;
  }
  let count = 0;
  for (const entry of entries) {
    const rel = path.join(relativeFrom, entry.name);
    if (entry.isDirectory()) {
      count += await copyTree(rel, path.join(relativeTo, entry.name), filter);
    } else if (filter(rel)) {
      await copyFile(path.join(relativeTo, entry.name));
      count += 1;
    }
  }
  return count;
}

async function setSize(dir) {
  let total = 0;
  let files = 0;
  const walk = async (current) => {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else {
        const stat = await fs.stat(full).catch(() => null);
        if (stat) {
          total += stat.size;
          files += 1;
        }
      }
    }
  };
  await walk(dir);
  return { total, files };
}

/** Gera data/controls.json (perfis de controles na tela) a partir do catálogo. */
async function buildControls() {
  const script = path.join(ROOT, 'tools', 'build-controls.mjs');
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`build-controls saiu com ${code}`))));
  });
}

async function main() {
  const started = Date.now();
  console.log('› Preparando recursos para dist/mirror…');

  try {
    await fs.access(path.join(DIST, 'index.html'));
  } catch {
    console.error('  dist/index.html não existe. Rode "npm run build" antes.');
    process.exitCode = 1;
    return;
  }

  // Marcas, sprites e favicons (sempre)
  await copyFile('/next-img/sprite.png');
  await copyFile('/next-img/favicons/favicon.ico');
  await copyFile('/next-img/favicons/ms-icon-144x144.png');
  await copyFile('/next-img/star-full.svg');
  await copyFile('/next-img/star-empty.svg');
  await copyFile('/_cdn/cj.ibxk.com.br/2022/11/19/19172349458000.png');

  // Fontes usadas pela interface
  const fontsDir = path.join(ROOT, '_cdn', 'fonts.gstatic.com');
  await copyTree('_cdn/fonts.gstatic.com', '_cdn/fonts.gstatic.com', (rel) => /inter\/v21|ibmplexsans\/v23/.test(rel.replace(/\\/g, '/')));

  if (!SKIP_THUMBS) {
    const assetsPath = path.join(ROOT, 'app', 'public', 'data', 'assets.json');
    let assets = null;
    try {
      assets = JSON.parse(await fs.readFile(assetsPath, 'utf8'));
    } catch {
      console.warn('  assets.json ausente — rode "npm run catalog". Seguindo sem capas.');
    }
    if (assets) {
      const list = [...new Set([...(assets.thumbnails || []), ...(assets.extras || [])])];
      console.log(`  ${list.length} capas para verificar…`);
      let index = 0;
      for (const rel of list) {
        await copyFile(rel);
        index += 1;
        if (index % 1000 === 0) console.log(`    ${index}/${list.length}`);
      }
    }
  } else {
    console.log('  capas ignoradas (--quick)');
  }

  if (WITH_GAMES) {
    const count = await copyTree('games', 'games');
    console.log(`  games/: ${count} arquivo(s)`);
  }

  if (WITH_RUFFLE) {
    const ruffleSrc = path.join(ROOT, 'node_modules', '@ruffle-rs', 'ruffle');
    let ok = true;
    try {
      await fs.access(ruffleSrc);
    } catch {
      ok = false;
    }
    if (!ok) {
      console.warn('  Ruffle não instalado (npm i @ruffle-rs/ruffle). Pulando.');
    } else {
      const target = path.join(DIST, 'vendor', 'ruffle');
      await fs.mkdir(target, { recursive: true });
      // O ruffle.js resolve os .wasm pelo caminho relativo, com nome versionado:
      // copiamos o pacote inteiro (sem mapas) para não quebrar esse caminho.
      const files = await fs.readdir(ruffleSrc);
      let copiedRuffle = 0;
      for (const file of files) {
        if (file.endsWith('.map')) continue;
        await fs.copyFile(path.join(ruffleSrc, file), path.join(target, file));
        copiedRuffle += 1;
      }
      console.log(`  vendor/ruffle pronto (${copiedRuffle} arquivos)`);
    }
  }

  await buildControls();

  const size = await setSize(MIRROR);
  console.log(`\n› Recursos prontos em ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`  copiados: ${copied} · inalterados: ${skipped} · ausentes: ${missing.length} · ${(size.total / 1024 / 1024).toFixed(1)} MB no total`);
  if (missing.length) console.log(`  primeiros ausentes: ${missing.slice(0, 5).join(', ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

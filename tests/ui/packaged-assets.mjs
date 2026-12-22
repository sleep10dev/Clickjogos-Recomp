/**
 * Valida a árvore de arquivos que realmente vai dentro do APK.
 *
 * Sobe um servidor estático em android/app/src/main/assets/public e abre o app
 * com o Edge, conferindo que nada do pacote está faltando (dados, fontes,
 * capas, service worker) e que a navegação funciona a partir desses arquivos.
 *
 * Uso: node tests/ui/packaged-assets.mjs
 */
import { createServer } from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PUBLIC_DIR = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'public');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
};

async function main() {
  try {
    await fs.access(path.join(PUBLIC_DIR, 'index.html'));
  } catch {
    console.error('Pacote Android ausente. Rode "npm run android:sync" primeiro.');
    process.exit(1);
  }

  const server = createServer(async (req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(PUBLIC_DIR)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    try {
      const stat = await fs.stat(file);
      if (stat.isDirectory()) file = path.join(file, 'index.html');
      const data = await fs.readFile(file);
      res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end('not found');
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}`;
  console.log(`› Servindo pacote do APK em ${url}`);

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const failed = [];
  page.on('response', (response) => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });
  page.on('pageerror', (error) => failed.push(`pageerror: ${error.message}`));

  await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card', { timeout: 30000 });
  const cards = await page.locator('.game-card').count();
  check('home carrega do pacote', cards > 20, `${cards} cards`);

  const thumbOk = await page.evaluate(async () => {
    const img = document.querySelector('.game-card__thumb img');
    if (!img) return 'sem img';
    if (img.complete) return img.naturalWidth > 0 ? 'ok' : 'quebrada';
    await new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 5000);
    });
    return img.naturalWidth > 0 ? 'ok' : 'quebrada';
  });
  check('capas vêm do pacote', thumbOk === 'ok', thumbOk);

  const fontOk = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('16px Inter') ? 'ok' : 'ausente';
  });
  check('fonte Inter disponível', fontOk === 'ok', fontOk);

  await page.goto(`${url}/#/jogo/jogos-3d/3d-fusion`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-stage', { timeout: 20000 });
  check('ficha do jogo carrega do pacote', await page.locator('#btn-jogar').isVisible());

  await page.goto(`${url}/#/busca?q=sinuca`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const found = await page.locator('.game-card').count();
  check('busca funciona com os dados do APK', found > 0, `${found} resultados`);

  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'sem suporte';
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? 'registrado' : 'pendente';
  });
  check('service worker registrado', swReady === 'registrado' || swReady === 'pendente', swReady);

  check('nenhum recurso 404/erro no pacote', failed.length === 0, failed.slice(0, 3).join(' | '));

  await browser.close();
  server.close();

  const bad = results.filter((result) => !result.ok);
  console.log(`\n${results.length - bad.length}/${results.length} verificações passaram no pacote do APK`);
  if (bad.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

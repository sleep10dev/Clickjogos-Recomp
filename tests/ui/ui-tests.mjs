/**
 * Testes de interface com Playwright usando o Microsoft Edge já instalado.
 *
 * Cobre: abertura, cards, categorias, busca, favoritos, recentes, página do
 * jogo e recusa de carregamento offline. Gera capturas em tests/ui/screenshots.
 *
 * Uso: node tests/ui/ui-tests.mjs [--url=http://127.0.0.1:5178] [--headed]
 */
import { chromium } from 'playwright-core';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(HERE, '..', '..');
const SHOTS = path.join(HERE, 'screenshots');
const args = process.argv.slice(2);
const url = (args.find((arg) => arg.startsWith('--url=')) || '--url=http://127.0.0.1:5178').split('=')[1];
const headed = args.includes('--headed');

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
}


/** Rola a página e espera as capas carregarem antes da captura. */
async function settleImages(page) {
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.9;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(async () => {
    const pending = [...document.images].filter((img) => !img.complete);
    await Promise.all(pending.map((img) => new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 4000);
    })));
  });
  await page.waitForTimeout(300);
}

async function main() {
  await fs.mkdir(SHOTS, { recursive: true });
  const browser = await chromium.launch({ channel: 'msedge', headless: !headed });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'pt-BR' });
  const page = await context.newPage();

  const consoleErrors = [];
  const appOrigin = new URL(url).origin;
  page.on('console', (message) => {
    // Erros de iframes de terceiros (portais de jogos) não contam como falha nossa.
    const from = message.location()?.url || '';
    if (!from.startsWith(appOrigin)) return;
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));

  // 1. Abertura
  const started = Date.now();
  await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card', { timeout: 25000 });
  const openMs = Date.now() - started;
  const cardCount = await page.locator('.game-card').count();
  check('home abre com cards', cardCount > 5, `${cardCount} cards em ${openMs} ms`);
  check('cabeçalho com marca', await page.locator('.header__brand img').isVisible());
  await settleImages(page);
  await page.screenshot({ path: path.join(SHOTS, '01-home.png'), fullPage: false });

  // 2. Título do documento
  const title = await page.title();
  check('título da home', /Click Jogos/i.test(title), title);

  // 3. Categoria
  await page.goto(`${url}/#/categoria/jogos-de-acao`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card', { timeout: 25000 });
  const categoryCards = await page.locator('.game-card').count();
  const categoryTitle = await page.locator('.category-head h1').textContent();
  check('categoria carrega grid', categoryCards >= 60, `${categoryCards} cards em "${categoryTitle}"`);
  await settleImages(page);
  await page.screenshot({ path: path.join(SHOTS, '02-categoria.png') });

  // 4. Favoritar na categoria
  const firstCard = page.locator('.game-card').first();
  const gameName = (await firstCard.locator('.game-card__name').textContent())?.trim();
  await firstCard.locator('.game-card__fav').click();
  await page.waitForTimeout(200);
  const favKey = await page.evaluate(() => Object.keys(localStorage).find((key) => key.includes('favorites')));
  const stored = favKey ? await page.evaluate((key) => localStorage.getItem(key), favKey) : null;
  check('favorito persiste no armazenamento', Boolean(stored) && stored.includes('jogo'), stored?.slice(0, 60));

  // 5. Página de favoritos
  await page.goto(`${url}/#/favoritos`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card, .empty-state', { timeout: 15000 });
  const favCards = await page.locator('.game-card').count();
  check('favoritos listam o jogo salvo', favCards === 1, `${favCards} card(s)`);
  await page.screenshot({ path: path.join(SHOTS, '03-favoritos.png') });

  // 6. Busca
  await page.goto(`${url}/#/busca?q=corrida`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.search-summary', { timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll('.game-card').length > 0, { timeout: 20000 });
  const searchCards = await page.locator('.game-card').count();
  const summary = (await page.locator('.search-summary').textContent())?.trim();
  check('busca retorna resultados', searchCards > 10, `${searchCards} cards · ${summary?.slice(0, 60)}`);
  await settleImages(page);
  await page.screenshot({ path: path.join(SHOTS, '04-busca.png') });

  // 7. Busca sem resultados
  await page.goto(`${url}/#/busca?q=zzzzzzqqqq`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.empty-state', { timeout: 20000 });
  check('busca vazia mostra estado vazio', await page.locator('.empty-state h2').isVisible());

  // 8. Página do jogo
  await page.goto(`${url}/#/jogo/jogos-3d/3d-fusion`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-stage', { timeout: 20000 });
  const gameTitle = (await page.locator('.game-page__title').textContent())?.trim();
  const hasPlay = await page.locator('#btn-jogar').isVisible();
  check('ficha do jogo monta com botão Jogar', hasPlay && gameTitle === '3D Fusion', gameTitle);
  await settleImages(page);
  await page.screenshot({ path: path.join(SHOTS, '05-jogo.png') });

  // 9. Recentes após iniciar o jogo (o iframe remoto não carrega no teste)
  await page.locator('#btn-jogar').click({ force: true });
  await page.waitForTimeout(600);
  const recentStored = await page.evaluate(() => localStorage.getItem('cjr:v1:recent'));
  check('histórico registra o jogo aberto', Boolean(recentStored) && recentStored.includes('3d-fusion'), recentStored?.slice(0, 70));
  const loadingVisible = await page.locator('[data-role="loading"]').isVisible().catch(() => false);
  check('estado de carregamento aparece sem travar a página', loadingVisible);

  // 9b. Controles na tela: sem app Android, nada é montado
  const semPad = await page.locator('.gamepad').count();
  check('navegador comum não ganha controles na tela', semPad === 0, `${semPad} pads`);

  // 9c. Simula a ponte nativa e confere os controles do jogo documentado
  let alvoControles = null;
  try {
    const mapa = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'dist', 'data', 'controls.json'), 'utf8'));
    const candidatos = Object.entries(mapa.games || {}).filter(([, v]) => v.confidence === 'documented' && v.keys?.includes('Space'));
    alvoControles = candidatos[0] ? { id: candidatos[0][0], ...candidatos[0][1] } : null;
  } catch (error) {
    check('mapa de controles disponível', false, String(error?.message || error));
  }

  if (alvoControles) {
    await page.addInitScript(() => {
      window.__cjForceNative = true;
      window.__cjKeys = [];
      window.__cjGameKeys = {
        key: async ({ name, down }) => { window.__cjKeys.push(`${name}:${down ? 'down' : 'up'}`); },
        awake: async () => {},
      };
    });
    // Recarrega de verdade: mudar só o hash não reinicia o app nem roda o init script.
    await page.goto('about:blank');
    await page.goto(`${url}/#/jogo/${alvoControles.id}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#btn-jogar', { timeout: 20000 });
    await page.locator('#btn-jogar').click({ force: true });
    const pad = page.locator('.gamepad');
    await pad.waitFor({ timeout: 8000 }).catch(() => {});
    const temPad = await pad.count();
    const layout = temPad ? await pad.getAttribute('data-layout') : null;
    check('app Android monta os controles na tela', temPad === 1, `${alvoControles.id} · layout ${layout}`);

    const botoes = temPad ? await page.locator('.gamepad__btn').count() : 0;
    check('controles têm D-pad e botões', botoes >= 5, `${botoes} botões`);

    const espaco = page.locator('.gamepad__btn[data-key="Space"]');
    if (await espaco.count()) {
      await espaco.dispatchEvent('pointerdown', { pointerId: 11, isPrimary: true });
      await page.waitForTimeout(80);
      await espaco.dispatchEvent('pointerup', { pointerId: 11, isPrimary: true });
      await page.waitForTimeout(120);
      const teclas = await page.evaluate(() => window.__cjKeys || []);
      check('botão envia keydown e keyup para o WebView', teclas.includes('SPACE:down') && teclas.includes('SPACE:up'), teclas.join(' '));
    } else {
      check('botão de ação presente', false, 'sem botão Space');
    }

    const btnPad = page.locator('[data-action="pad"]');
    check('barra tem botão de controles', (await btnPad.count()) === 1);
    await btnPad.click({ force: true });
    await page.waitForTimeout(250);
    const oculto = await pad.evaluate((node) => node.classList.contains('is-hidden')).catch(() => null);
    check('botão da barra oculta os controles', oculto === true, String(oculto));
    await page.screenshot({ path: path.join(SHOTS, '05b-controles.png') });

    await page.addInitScript(() => { window.__cjForceNative = false; });
  }

  // 10. Offline: interface continua de pé
  await context.setOffline(true);
  await page.goto(`${url}/#/favoritos`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(800);
  const offlineHeader = await page.locator('.header__brand img').isVisible().catch(() => false);
  check('interface permanece acessível offline', offlineHeader);
  await page.screenshot({ path: path.join(SHOTS, '06-offline.png') });
  await context.setOffline(false);

  // 11. Filtro de disponibilidade offline
  await page.goto(`${url}/#/categoria/jogos-de-acao`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card', { timeout: 25000 });
  const availabilityChips = page.locator('.chip-row').nth(1).locator('.chip');
  const chipsText = await availabilityChips.allInnerTexts();
  check('filtro de disponibilidade presente', chipsText.some((text) => /Disponível offline/i.test(text)), chipsText.join(' / '));
  await availabilityChips.nth(1).click();
  await page.waitForTimeout(400);
  const offlineEmpty = await page.locator('.empty-state h2').textContent().catch(() => '');
  check('sem pacotes: filtro offline explica o motivo', /offline ainda/i.test(offlineEmpty || ''), offlineEmpty?.trim());
  await availabilityChips.nth(0).click();
  await page.waitForTimeout(300);
  check('filtro volta a listar tudo', (await page.locator('.game-card').count()) > 20);

  // 12. Configurações: pacotes locais
  await page.goto(`${url}/#/config`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.settings-row', { timeout: 15000 });
  const settingsText = await page.locator('main').innerText();
  check('configurações expõem pasta de pacotes', /Procurar pacotes/.test(settingsText));

  // 13. Gaveta de categorias e página de todas as categorias
  await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.game-card', { timeout: 25000 });
  await page.locator('.header__menu').click();
  await page.waitForSelector('.drawer.is-open', { timeout: 5000 });
  const drawerLinks = await page.locator('.drawer__link').count();
  check('gaveta de categorias abre', drawerLinks > 40, `${drawerLinks} links`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const drawerClosed = await page.locator('.drawer', { hasText: 'Categorias' }).count();
  check('gaveta fecha com Esc', drawerClosed === 0, `${drawerClosed} gaveta(s) restante(s)`);

  await page.goto(`${url}/#/categorias`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.category-tile', { timeout: 15000 });
  const tiles = await page.locator('.category-tile').count();
  check('página de categorias lista todas', tiles >= 50, `${tiles} categorias`);

  // 12. Mobile
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'pt-BR' });
  const mpage = await mobile.newPage();
  await mpage.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
  await mpage.waitForSelector('.game-card', { timeout: 25000 });
  const tabbarVisible = await mpage.locator('.tabbar').isVisible();
  const noHorizontalScroll = await mpage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  check('navegação inferior visível no mobile', tabbarVisible);
  check('sem rolagem horizontal no mobile', noHorizontalScroll);
  await settleImages(mpage);
  await mpage.screenshot({ path: path.join(SHOTS, '07-mobile.png'), fullPage: false });
  await mpage.goto(`${url}/#/jogo/jogos-de-acao/fireboy-and-watergirl-1-in-forest-temple`, { waitUntil: 'domcontentloaded' });
  await mpage.waitForSelector('.game-stage', { timeout: 20000 });
  await settleImages(mpage);
  await mpage.screenshot({ path: path.join(SHOTS, '08-mobile-jogo.png') });
  await mobile.close();

  check('sem erros de console', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} verificações passaram`);
  if (failed.length) {
    console.log('falhas:', failed.map((item) => item.name).join(', '));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

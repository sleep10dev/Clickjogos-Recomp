/**
 * Shell de desktop (Windows e Linux) para o Click Jogos Reborn.
 *
 * Aplicação: dist/ servido por um protocolo próprio (cjapp://app/…), o que dá
 * uma origem estável e permite armazenamento local, service worker e
 * carregamento dos recursos do espelho sem `file://`.
 *
 * Jogos locais: cjgame://local/… roda em origem separada da aplicação, então o
 * conteúdo baixado fica isolado do código da interface.
 */
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell } = require('electron');
const { createReadStream } = require('node:fs');
const { Readable } = require('node:stream');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');

const isDev = Boolean(process.env.CJR_DEV);
const DIST = path.join(__dirname, '..', 'dist');
const REPO_ROOT = path.join(__dirname, '..');
const APP_SCHEME = 'cjapp';
const GAME_SCHEME = 'cjgame';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.swf': 'application/x-shockwave-flash',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
};

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
  { scheme: GAME_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);

let mainWindow = null;

// Diretório de dados alternativo, usado pelos testes automatizados.
if (process.env.CJR_USER_DATA) {
  app.setPath('userData', process.env.CJR_USER_DATA);
}

function gamesDir() {
  return path.join(app.getPath('userData'), 'games');
}

function ensureGamesDir() {
  const dir = gamesDir();
  fs.mkdirSync(dir, { recursive: true });
  const readme = path.join(dir, 'LEIA-ME.txt');
  if (!fs.existsSync(readme)) {
    fs.writeFileSync(
      readme,
      [
        'Pacotes de jogos locais do Click Jogos Reborn',
        '',
        'Coloque cada jogo em games/<categoria>/<slug>/ contendo index.html',
        '(ou um arquivo .swf para jogos Flash).',
        '',
        'O identificador precisa ser o mesmo da ficha no catálogo:',
        '  games/jogos-3d/3d-fusion/index.html',
        '',
        'Opcional: um game.json na pasta do jogo com title, description, thumbnail,',
        'format ("html5" ou "flash"), entry, credits e license.',
        '',
      ].join('\n'),
      'utf8',
    );
  }
  return dir;
}

/** Procura um pacote local no diretório do usuário e, depois, no repositório. */
function candidateRoots() {
  const roots = [gamesDir()];
  const repoGames = path.join(REPO_ROOT, 'games');
  if (fs.existsSync(repoGames)) roots.push(repoGames);
  return roots;
}

function safeJoin(root, relative) {
  const normalized = path.normalize(path.join(root, relative));
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (!normalized.startsWith(rootWithSep) && normalized !== root) return null;
  return normalized;
}

/**
 * Resposta de arquivo com Content-Type explícito.
 * `net.fetch('file://…')` não informa MIME de forma confiável, e WebAssembly só
 * compila com `application/wasm`. Também suporta Range para mídia dos jogos.
 */
async function fileResponse(filePath, request) {
  const stat = await fsp.stat(filePath);
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };
  const range = request?.headers?.get?.('range');
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end) {
        const partial = Readable.toWeb(createReadStream(filePath, { start, end }));
        return new Response(partial, {
          status: 206,
          headers: {
            ...headers,
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Content-Length': String(end - start + 1),
          },
        });
      }
    }
  }
  const stream = Readable.toWeb(createReadStream(filePath));
  return new Response(stream, { status: 200, headers: { ...headers, 'Content-Length': String(stat.size) } });
}

function registerProtocols() {
  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    let relative = decodeURIComponent(url.pathname);
    if (!relative || relative === '/') relative = '/index.html';

    // Recursos do espelho e pacotes locais ficam no repositório/dist.
    const distFile = safeJoin(DIST, relative.replace(/^\//, ''));
    if (distFile && fs.existsSync(distFile) && fs.statSync(distFile).isFile()) {
      return fileResponse(distFile, request);
    }

    const repoFile = safeJoin(REPO_ROOT, relative.replace(/^\//, ''));
    if (repoFile && fs.existsSync(repoFile) && fs.statSync(repoFile).isFile()) {
      return fileResponse(repoFile, request);
    }

    if (!path.extname(relative)) {
      const fallback = path.join(DIST, 'index.html');
      if (fs.existsSync(fallback)) return fileResponse(fallback, request);
    }
    return new Response('Recurso não encontrado', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  });

  protocol.handle(GAME_SCHEME, async (request) => {
    const url = new URL(request.url);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '');
    for (const root of candidateRoots()) {
      const target = safeJoin(root, relative);
      if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return fileResponse(target, request);
      }
    }
    return new Response('Pacote local não encontrado', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  });
}

/** Lista os pacotes presentes em games/ usando a mesma convenção do scanner. */
async function scanLocalGames() {
  const games = {};
  for (const root of candidateRoots()) {
    let categories;
    try {
      categories = await fsp.readdir(root, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const category of categories) {
      if (!category.isDirectory() || category.name.startsWith('.')) continue;
      const categoryPath = path.join(root, category.name);
      let entries;
      try {
        entries = await fsp.readdir(categoryPath, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
        const id = `${category.name}/${entry.name}`;
        if (games[id]) continue;
        const dir = path.join(categoryPath, entry.name);
        let files;
        try {
          files = await fsp.readdir(dir);
        } catch {
          continue;
        }
        let meta = null;
        const metaFile = files.find((file) => file.toLowerCase() === 'game.json');
        if (metaFile) {
          try {
            meta = JSON.parse(await fsp.readFile(path.join(dir, metaFile), 'utf8'));
          } catch {
            meta = null;
          }
        }
        const lower = files.map((file) => ({ file, low: file.toLowerCase() }));
        const entryFile =
          (meta && meta.entry) ||
          lower.find((item) => item.low === 'index.html')?.file ||
          lower.find((item) => item.low.endsWith('.html'))?.file ||
          lower.find((item) => item.low.endsWith('.swf'))?.file;
        if (!entryFile) continue;
        const format = meta?.format || (entryFile.toLowerCase().endsWith('.swf') ? 'flash' : 'html5');
        games[id] = {
          id,
          path: `${category.name}/${entry.name}/${entryFile}`,
          entry: entryFile,
          format,
          title: meta?.title || null,
          category: meta?.category || category.name,
          description: meta?.description || null,
          thumbnail: meta?.thumbnail || null,
          credits: meta?.credits || null,
          license: meta?.license || null,
          origin: path.relative(REPO_ROOT, root) ? 'userData' : 'repo',
        };
      }
    }
  }
  return games;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: '#2e323d',
    title: 'Click Jogos Reborn',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(DIST, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL(`${APP_SCHEME}://app/index.html`);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Impede que o conteúdo remoto navegue a janela principal para fora do app.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${APP_SCHEME}://`)) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });

  if (process.env.CJR_SMOKE === 'local-game') runLocalGameTest();
  else if (process.env.CJR_SMOKE) runSmokeTest();
}

/**
 * Segundo modo de teste: abre um pacote local (fixture) e verifica se o jogo
 * carrega de cjgame:// sem internet, sem overlay de carregamento e sem erro.
 */
function runLocalGameTest() {
  const id = process.env.CJR_SMOKE_GAME || 'jogos-classicos/pong-fixture';
  const reportPath = process.env.CJR_SMOKE_REPORT;
  const shotPath = process.env.CJR_SMOKE_SHOT;
  const errors = [];

  const allLogs = [];
  mainWindow.webContents.on('console-message', (event, level, message) => {
    const text = typeof event === 'object' && event.message ? event.message : message;
    const lvl = typeof event === 'object' && event.level ? event.level : level;
    allLogs.push(`${lvl}: ${String(text).slice(0, 300)}`);
    if (lvl === 'error' || lvl === 3) errors.push(text);
  });

  mainWindow.webContents.once('did-finish-load', async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    try {
      await wait(2500);
      await mainWindow.webContents.executeJavaScript(`location.hash = '#/jogo/${id}'`);
      await wait(2500);
      const before = await mainWindow.webContents.executeJavaScript(`(() => ({
        title: document.querySelector('.game-page__title')?.textContent || null,
        pill: document.querySelector('.game-page__meta .status-pill')?.textContent?.trim() || null,
        hasPlay: Boolean(document.getElementById('btn-jogar')),
        notice: document.querySelector('.notice')?.textContent?.trim().slice(0, 80) || null,
      }))()`);

      await mainWindow.webContents.executeJavaScript(`document.getElementById('btn-jogar')?.click()`);
      await wait(Number(process.env.CJR_SMOKE_WAIT || 3500));

      const after = await mainWindow.webContents.executeJavaScript(`(() => {
        const stage = document.querySelector('.game-stage');
        const frame = stage?.querySelector('iframe');
        const ruffle = stage?.querySelector('ruffle-player');
        return {
          iframeSrc: frame ? frame.getAttribute('src') : null,
          rufflePlayer: Boolean(ruffle),
          ruffleSrc: ruffle ? (ruffle.getAttribute('src') || ruffle.dataset.swf || null) : null,
          ruffleApi: typeof window.RufflePlayer,
          loadingVisible: Boolean(stage?.querySelector('[data-role="loading"]')),
          errorPanel: Boolean(stage?.querySelector('.game-stage__error')),
          errorTitle: stage?.querySelector('.game-stage__error h2')?.textContent || null,
          offlineTarget: navigator.onLine,
        };
      })()`);

      if (shotPath) {
        const image = await mainWindow.webContents.capturePage();
        await fsp.writeFile(shotPath, image.toPNG());
      }
      const diagnostics = await mainWindow.webContents.executeJavaScript(`(() => {
        const stage = document.querySelector('.game-stage');
        const player = stage?.querySelector('ruffle-player');
        const rect = player ? player.getBoundingClientRect() : null;
        return {
          playerRect: rect ? { w: Math.round(rect.width), h: Math.round(rect.height) } : null,
          playerTag: player ? player.tagName : null,
          shadow: player && player.shadowRoot ? player.shadowRoot.innerHTML.slice(0, 400) : 'sem shadow',
          stageHtml: stage ? stage.innerHTML.slice(0, 240) : null,
        };
      })()`);
      await fsp.writeFile(reportPath, JSON.stringify({ ...before, ...after, ...diagnostics, errors, logs: allLogs.slice(0, 25) }, null, 1));
    } catch (error) {
      await fsp.writeFile(reportPath, JSON.stringify({ errors: [...errors, String(error)] }, null, 1)).catch(() => {});
    }
    app.exit(0);
  });
}

/**
 * Modo de teste automatizado (usado por tests/electron/smoke.cjs): espera a
 * interface montar, tira uma captura e grava um relatório em JSON.
 */
function runSmokeTest() {
  const shotPath = process.env.CJR_SMOKE;
  const reportPath = process.env.CJR_SMOKE_REPORT;
  const errors = [];
  const logs = [];

  mainWindow.webContents.on('console-message', (event, level, message) => {
    const text = typeof event === 'object' && event.message ? event.message : message;
    const lvl = typeof event === 'object' && event.level ? event.level : level;
    logs.push(`${lvl}: ${text}`);
    if (lvl === 'error' || lvl === 3) errors.push(text);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => errors.push(`render-process-gone: ${details.reason}`));

  mainWindow.webContents.once('did-finish-load', async () => {
    try {
      await new Promise((resolve) => setTimeout(resolve, 4000));
      const info = await mainWindow.webContents.executeJavaScript(`(() => {
        const cards = document.querySelectorAll('.game-card').length;
        const title = document.title;
        const headerText = document.querySelector('.header__brand img') ? 'ok' : 'missing';
        const dataLoaded = document.querySelector('.section__title') ? 'ok' : 'missing';
        return { cards, title, headerText, dataLoaded, url: location.href };
      })()`);
      const image = await mainWindow.webContents.capturePage();
      await fsp.writeFile(shotPath, image.toPNG());
      await fsp.writeFile(
        reportPath,
        JSON.stringify({ ...info, errors, logs: logs.slice(0, 30), version: app.getVersion(), electron: process.versions.electron }, null, 1),
      );
    } catch (error) {
      await fsp.writeFile(reportPath, JSON.stringify({ errors: [...errors, String(error)] }, null, 1)).catch(() => {});
    }
    app.exit(0);
  });
}

function buildMenu() {
  const template = [
    {
      label: 'Arquivo',
      submenu: [
        { label: 'Página inicial', accelerator: 'Alt+Home', click: () => mainWindow?.loadURL(`${APP_SCHEME}://app/index.html#/`) },
        { label: 'Buscar', accelerator: 'CmdOrCtrl+F', click: () => mainWindow?.loadURL(`${APP_SCHEME}://app/index.html#/busca`) },
        { type: 'separator' },
        { label: 'Abrir pasta de jogos', click: () => shell.openPath(ensureGamesDir()) },
        { type: 'separator' },
        { role: 'quit', label: 'Sair' },
      ],
    },
    {
      label: 'Editar',
      submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }],
    },
    {
      label: 'Exibir',
      submenu: [
        { role: 'reload', label: 'Recarregar' },
        { role: 'toggleDevTools', label: 'Ferramentas de desenvolvedor' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Tamanho normal' },
        { role: 'zoomIn', label: 'Aumentar' },
        { role: 'zoomOut', label: 'Diminuir' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tela cheia' },
      ],
    },
    {
      label: 'Ajuda',
      submenu: [
        { label: 'Sobre o Click Jogos Reborn', click: () => mainWindow?.loadURL(`${APP_SCHEME}://app/index.html#/sobre`) },
        {
          label: 'Informações da versão',
          click: () =>
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Click Jogos Reborn',
              message: `Versão ${app.getVersion()}`,
              detail: `Electron ${process.versions.electron}\nChromium ${process.versions.chrome}\nNode ${process.versions.node}\nPacotes locais: ${gamesDir()}`,
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerProtocols();
    ensureGamesDir();

    // Permissões: só tela cheia é necessária; o resto é negado por padrão.
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      callback(permission === 'fullscreen');
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'fullscreen');

    ipcMain.handle('games:list', async () => scanLocalGames());
    ipcMain.handle('games:open-folder', async () => shell.openPath(ensureGamesDir()));
    ipcMain.handle('app:info', () => ({
      version: app.getVersion(),
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      platform: process.platform,
      gamesDir: gamesDir(),
    }));
    ipcMain.handle('shell:open-external', async (_event, url) => {
      if (/^https?:/i.test(String(url))) await shell.openExternal(String(url));
    });

    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

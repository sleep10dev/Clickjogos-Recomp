/**
 * Ponto de entrada: monta a estrutura fixa, resolve rotas e cuida dos erros
 * de carregamento para que nunca exista tela em branco.
 */

import './styles/app.css';
import { h, clear } from './core/dom.js';
import { router } from './core/router.js';
import { catalog } from './core/catalog.js';
import { mountHeader } from './ui/header.js';
import { openDrawer, closeDrawer } from './ui/drawer.js';
import { icon } from './ui/icons.js';
import { renderHome } from './pages/home.js';
import { renderCategory } from './pages/category.js';
import { renderGame } from './pages/game.js';
import { renderSearch } from './pages/search.js';
import { renderFavorites } from './pages/favorites.js';
import { renderRecent } from './pages/recent.js';
import { renderCategories } from './pages/categories.js';
import { renderSettings } from './pages/settings.js';
import { renderAbout } from './pages/about.js';
import { renderNotFound } from './pages/notfound.js';
import { installBackHandler, isNativeApp } from './core/native.js';

const main = document.getElementById('conteudo');
const headerRoot = document.getElementById('cabecalho');
const footerRoot = document.getElementById('rodape');

// Cabeçalho do documento injetado em tempo de execução para que os caminhos do
// espelho não dependam do empacotador.
function headLink(rel, href, extra = {}) {
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  for (const [key, value] of Object.entries(extra)) link.setAttribute(key, value);
  document.head.append(link);
}
headLink('icon', './mirror/next-img/favicons/favicon.ico');
headLink('apple-touch-icon', './mirror/next-img/favicons/ms-icon-144x144.png');
headLink('manifest', './manifest.webmanifest');
headLink('preload', '/fonts/inter-latin.woff2', { as: 'font', type: 'font/woff2', crossorigin: 'anonymous' });

let cleanup = null;
let categoriesCache = null;

async function getCategories() {
  if (!categoriesCache) categoriesCache = await catalog.loadCategories();
  return categoriesCache;
}

const header = mountHeader(headerRoot, {
  onOpenMenu: async () => openDrawer(await getCategories()),
});

// No APK, o botão "voltar" do sistema passa a navegar no app antes de fechar.
installBackHandler({ closeDrawer });
if (isNativeApp()) document.documentElement.classList.add('is-native-app');

function mountFooter() {
  footerRoot.replaceChildren(
    h('div.container', null, [
      h('div.footer__grid', null, [
        h('div', null, [
          h('p.footer__title', null, 'Click Jogos Reborn'),
          h('p', { style: { lineHeight: '1.7', maxWidth: '420px' } },
            'Reconstrução da experiência clássica do Click Jogos: catálogo preservado, navegação por categorias, busca, favoritos e histórico — tudo funcionando no dispositivo.'),
          h('div.footer__badges', null, [
            h('a.btn.btn--primary.btn--sm', { href: '#/categorias' }, 'Explorar categorias'),
            h('a.btn.btn--ghost.btn--sm', { href: '#/config' }, [icon('settings', { size: 15 }), 'Configurações']),
          ]),
        ]),
        h('div', null, [
          h('p.footer__title', null, 'Navegar'),
          h('ul.footer__list', null, [
            h('li', null, [h('a', { href: '#/' }, 'Início')]),
            h('li', null, [h('a', { href: '#/favoritos' }, 'Favoritos')]),
            h('li', null, [h('a', { href: '#/recentes' }, 'Jogados recentemente')]),
            h('li', null, [h('a', { href: '#/busca' }, 'Buscar')]),
          ]),
        ]),
        h('div', null, [
          h('p.footer__title', null, 'Projeto'),
          h('ul.footer__list', null, [
            h('li', null, [h('a', { href: '#/sobre' }, 'Sobre e direitos')]),
            h('li', null, [h('a', { href: '#/categorias' }, 'Todas as categorias')]),
            h('li', null, [h('a', { href: '#/config' }, 'Diagnóstico e dados')]),
          ]),
        ]),
      ]),
      h('p.footer__note', null,
        'Projeto de preservação digital sem fins comerciais. Jogos, imagens e textos pertencem aos seus autores e portais de origem. As fichas foram reconstruídas a partir das páginas originais do Click Jogos; nada foi inventado.'),
    ]),
  );
}

function mountTabbar() {
  const bar = h('nav.tabbar', { 'aria-label': 'Navegação principal' });
  const items = [
    { href: '#/', label: 'Início', icon: 'home', match: (p) => p === '/' },
    { href: '#/categorias', label: 'Categorias', icon: 'grid', match: (p) => p.startsWith('/categoria') },
    { href: '#/favoritos', label: 'Favoritos', icon: 'heart', match: (p) => p === '/favoritos' },
    { href: '#/recentes', label: 'Recentes', icon: 'clock', match: (p) => p === '/recentes' },
  ];
  for (const item of items) {
    bar.append(
      h('a.tabbar__item', { href: item.href, dataset: { match: item.href } }, [icon(item.icon, { size: 22 }), h('span', null, item.label)]),
    );
  }
  document.body.append(bar);
  return (path) => {
    for (const link of bar.querySelectorAll('.tabbar__item')) {
      const href = link.dataset.match;
      const active =
        href === '#/' ? path === '/' : path === href.slice(1) || (href === '#/categorias' && path.startsWith('/categoria'));
      link.classList.toggle('is-active', active);
    }
  };
}

function offlineBanner() {
  const existing = document.getElementById('aviso-offline');
  if (navigator.onLine !== false) {
    existing?.remove();
    return;
  }
  if (existing) return;
  const bar = h('div', {
    id: 'aviso-offline',
    style: {
      position: 'fixed',
      top: 'var(--header-h)',
      left: '0',
      right: '0',
      zIndex: '850',
      display: 'flex',
      gap: '8px',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '7px 12px',
      background: '#fff5e5',
      color: '#8a5300',
      fontSize: '13px',
      fontWeight: '600',
      borderBottom: '1px solid #f3ce94',
    },
  }, [icon('wifiOff', { size: 16 }), 'Você está offline: catálogo, favoritos e histórico continuam disponíveis; jogos sem pacote local não abrem.']);
  document.body.append(bar);
}

async function resolveRoute(route) {
  const { path, query } = route;
  const parts = path.split('/').filter(Boolean);

  if (parts.length === 0) return renderHome(main);
  if (parts[0] === 'categoria' && parts[1]) return renderCategory(main, { slug: decodeURIComponent(parts[1]) });
  if (parts[0] === 'jogo' && parts.length >= 3) {
    const id = `${decodeURIComponent(parts[1])}/${decodeURIComponent(parts.slice(2).join('/'))}`;
    return renderGame(main, { id });
  }
  if (parts[0] === 'busca') return renderSearch(main, { query });
  if (parts[0] === 'favoritos') return renderFavorites(main);
  if (parts[0] === 'recentes') return renderRecent(main);
  if (parts[0] === 'categorias') return renderCategories(main);
  if (parts[0] === 'config') return renderSettings(main);
  if (parts[0] === 'sobre') return renderAbout(main);
  return renderNotFound(main);
}

function renderError(error) {
  console.error('[app] falha ao renderizar', error);
  main.replaceChildren(
    h('div.container', null, [
      h('div.error-state', null, [
        h('div.error-state__icon', null, [icon('warning', { size: 30 })]),
        h('h1', null, 'Algo saiu do previsto'),
        h('p', null, 'Não foi possível montar esta tela. Os dados do catálogo podem não ter sido carregados ainda.'),
        h('pre', { style: { fontSize: '12px', color: '#8a8f98', whiteSpace: 'pre-wrap', maxWidth: '620px' } }, String(error?.message || error)),
        h('div.error-state__actions', null, [
          h('button.btn.btn--primary', { type: 'button', onclick: () => window.location.reload() }, [icon('reload', { size: 17 }), 'Recarregar']),
          h('a.btn.btn--ghost', { href: '#/' }, 'Ir para o início'),
        ]),
      ]),
    ]),
  );
}

let rendering = false;

async function handleRoute(route) {
  if (rendering) return;
  rendering = true;
  try {
    if (typeof cleanup === 'function') {
      try {
        cleanup();
      } catch (error) {
        console.warn('[app] limpeza da tela anterior falhou', error);
      }
      cleanup = null;
    }
    closeDrawer();
    header.update(route);
    updateTabbar(route.path);
    clear(main);
    const result = await resolveRoute(route);
    cleanup = typeof result === 'function' ? result : null;
    if (route.reason !== 'init') router.restoreScroll();
  } catch (error) {
    renderError(error);
  } finally {
    rendering = false;
  }
}

const updateTabbar = mountTabbar();
mountFooter();
offlineBanner();
window.addEventListener('online', () => {
  offlineBanner();
  window.dispatchEvent(new CustomEvent('cjr:connection', { detail: { online: true } }));
});
window.addEventListener('offline', () => {
  offlineBanner();
  window.dispatchEvent(new CustomEvent('cjr:connection', { detail: { online: false } }));
});

router.onChange(handleRoute);
router.start();

// Aquece o índice em segundo plano para que a primeira navegação seja instantânea.
requestIdleCallback?.(() => {
  catalog.loadIndex().catch(() => {});
  catalog.loadCategories().catch(() => {});
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('[app] service worker não registrado', error);
    });
  });
}

window.addEventListener('keydown', (event) => {
  const target = event.target;
  if (event.key === '/' && !(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
    event.preventDefault();
    header.focusSearch();
  }
});

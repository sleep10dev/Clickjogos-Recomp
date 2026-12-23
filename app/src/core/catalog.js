/**
 * Camada de catálogo.
 *
 * Os dados vêm do gerador (tools/build-catalog.mjs) e são carregados em etapas
 * para manter a abertura da aplicação rápida mesmo com 7.200+ jogos:
 *
 *   catalog.index.json  → id, título, categoria, thumbnail (abertura)
 *   catalog.search.json → texto normalizado para busca (sob demanda)
 *   games/<categoria>.json → ficha completa (página do jogo)
 *   local-games.json    → pacotes baixados presentes em /games (opcional)
 */

const DATA_BASE = './data';

const cache = {
  index: null,
  search: null,
  categories: null,
  home: null,
  local: null,
  controls: null,
  sources: null,
  sourcesGeneratedAt: null,
  details: new Map(),
  pending: new Map(),
};

function withPending(key, factory) {
  if (!cache.pending.has(key)) {
    const promise = factory().finally(() => cache.pending.delete(key));
    cache.pending.set(key, promise);
  }
  return cache.pending.get(key);
}

async function fetchJson(path, { optional = false } = {}) {
  const response = await fetch(path, { cache: 'default' });
  if (!response.ok) {
    if (optional && response.status === 404) return null;
    throw new Error(`Falha ao carregar ${path} (${response.status})`);
  }
  const type = response.headers.get('content-type') || '';
  // Servidores de desenvolvimento devolvem index.html em rotas ausentes.
  if (!type.includes('json')) {
    if (optional) return null;
    throw new Error(`${path} não é um arquivo JSON (${type || 'tipo desconhecido'})`);
  }
  try {
    return await response.json();
  } catch (error) {
    if (optional) return null;
    throw new Error(`${path} inválido: ${error.message}`);
  }
}

export function assetUrl(path) {
  if (!path) return null;
  if (/^(https?:|data:|blob:|cjr-local)/.test(path)) return path;
  return `./mirror${path.startsWith('/') ? '' : '/'}${path}`;
}

export const catalog = {
  async loadIndex() {
    if (cache.index) return cache.index;
    return withPending('index', async () => {
      const data = await fetchJson(`${DATA_BASE}/catalog.index.json`);
      const games = (data.games || []).map((game) => ({ ...game, thumbnailUrl: assetUrl(game.thumbnail) }));
      const byId = new Map(games.map((game) => [game.id, game]));
      const byCategory = new Map();
      for (const game of games) {
        const key = game.category || 'sem-categoria';
        if (!byCategory.has(key)) byCategory.set(key, []);
        byCategory.get(key).push(game);
      }
      cache.index = { generatedAt: data.generatedAt, totals: data.totals, games, byId, byCategory };
      return cache.index;
    });
  },

  async loadSearchText() {
    if (cache.search) return cache.search;
    return withPending('search', async () => {
      const rows = await fetchJson(`${DATA_BASE}/catalog.search.json`);
      const map = new Map(rows.map(([id, title, description]) => [id, `${title} ${description}`]));
      cache.search = map;
      return map;
    });
  },

  async loadCategories() {
    if (cache.categories) return cache.categories;
    return withPending('categories', async () => {
      const data = await fetchJson(`${DATA_BASE}/categories.json`);
      cache.categories = data.categories || [];
      return cache.categories;
    });
  },

  async loadHome() {
    if (cache.home) return cache.home;
    return withPending('home', async () => {
      const data = await fetchJson(`${DATA_BASE}/home.json`);
      cache.home = data || { stories: [], banners: [], sections: [] };
      return cache.home;
    });
  },

  async loadLocalGames() {
    if (cache.local !== null) return cache.local;
    return withPending('local', async () => {
      const merged = {};
      // No desktop, o shell varre a pasta de jogos do usuário em tempo real,
      // então basta soltar um pacote novo e recarregar a janela.
      if (typeof window !== 'undefined' && typeof window.clickjogos?.getLocalGames === 'function') {
        try {
          Object.assign(merged, await window.clickjogos.getLocalGames());
        } catch (error) {
          console.warn('[catalog] falha ao listar pacotes do shell', error);
        }
      }
      const data = await fetchJson(`${DATA_BASE}/local-games.json`, { optional: true }).catch(() => null);
      cache.local = { ...(data?.games || {}), ...merged };
      return cache.local;
    });
  },

  /**
   * Perfis de controles na tela (tools/build-controls.mjs).
   * Opcional: sem o arquivo, nenhum jogo recebe pad automaticamente.
   */
  async loadControls() {
    if (cache.controls !== null) return cache.controls;
    return withPending('controls', async () => {
      const data = await fetchJson(`${DATA_BASE}/controls.json`, { optional: true }).catch(() => null);
      cache.controls = data?.games || {};
      return cache.controls;
    });
  },

  /**
   * Retrato da última verificação das fontes (tools/check-sources.mjs).
   * Opcional: se o arquivo não existir, nada é exibido.
   */
  async loadSourceReport() {
    if (cache.sources !== null) return cache.sources;
    return withPending('sources', async () => {
      const data = await fetchJson(`${DATA_BASE}/sources-report.json`, { optional: true });
      cache.sources = data?.games || {};
      cache.sourcesGeneratedAt = data?.generatedAt || null;
      return cache.sources;
    });
  },

  sourcesGeneratedAt() {
    return cache.sourcesGeneratedAt || null;
  },

  async loadCategoryDetails(slug) {
    const key = slug || 'sem-categoria';
    if (cache.details.has(key)) return cache.details.get(key);
    return withPending(`details:${key}`, async () => {
      const data = await fetchJson(`${DATA_BASE}/games/${encodeURIComponent(key)}.json`, { optional: true });
      const games = (data?.games || []).map((game) => ({
        ...game,
        thumbnailUrl: assetUrl(game.thumbnail),
      }));
      const byId = new Map(games.map((game) => [game.id, game]));
      cache.details.set(key, byId);
      return byId;
    });
  },

  async getGame(id) {
    if (!id) return null;
    await catalog.loadSourceReport();
    const [categorySlug] = id.split('/');
    try {
      const details = await catalog.loadCategoryDetails(categorySlug);
      const full = details.get(id);
      if (full) return catalog.decorate(full);
    } catch {
      /* categoria ausente: cai para o índice */
    }
    const index = await catalog.loadIndex();
    const summary = index.byId.get(id);
    return summary ? catalog.decorate(summary) : null;
  },

  /** Anexa estado local (pacote baixado) e URL de thumbnail a um registro. */
  decorate(game) {
    if (!game) return game;
    const local = cache.local?.[game.id] || null;
    return {
      ...game,
      sourceCheck: cache.sources?.[game.id] || null,
      thumbnailUrl: game.thumbnailUrl || assetUrl(game.thumbnail),
      local: local
        ? {
            ...local,
            url: local.url || null,
          }
        : null,
    };
  },

  async ready() {
    const [index, categories, home] = await Promise.all([
      catalog.loadIndex(),
      catalog.loadCategories(),
      catalog.loadHome(),
    ]);
    const local = await catalog.loadLocalGames();
    catalog.mergeLocalOnly(index, local);
    return { index, categories, home, totals: index.totals };
  },

  /**
   * Pacotes locais que não existem no espelho entram no índice usando os
   * metadados do game.json. Nada é inventado: sem título no game.json, o
   * título vem do nome da pasta.
   */
  mergeLocalOnly(index, local) {
    if (!local || !index) return;
    for (const [id, entry] of Object.entries(local)) {
      if (index.byId.has(id)) continue;
      const [categorySlug] = id.split('/');
      const summary = {
        id,
        title: entry.title || id.split('/').pop().replace(/-/g, ' '),
        category: entry.category || categorySlug || null,
        thumbnail: entry.thumbnail || null,
        platform: 'local',
        rating: null,
        publishedAt: entry.addedAt || null,
        localOnly: true,
        thumbnailUrl: entry.thumbnail ? assetUrl(entry.thumbnail) : null,
      };
      index.games.push(summary);
      index.byId.set(id, summary);
      const key = summary.category || 'sem-categoria';
      if (!index.byCategory.has(key)) index.byCategory.set(key, []);
      index.byCategory.get(key).push(summary);
    }
  },

  /** Reaplica a mesclagem de pacotes locais (após um novo scan). */
  refreshLocal() {
    cache.local = null;
    return catalog.loadLocalGames().then((local) => {
      if (cache.index) catalog.mergeLocalOnly(cache.index, local);
      return local;
    });
  },

  totals() {
    return cache.index?.totals || null;
  },

  /** Um jogo só é "offline" quando existe pacote local de verdade. */
  isOfflineReady(game) {
    return Boolean(game?.local?.path || cache.local?.[game?.id]?.path);
  },

  offlineCount(games) {
    return games.reduce((total, game) => total + (catalog.isOfflineReady(game) ? 1 : 0), 0);
  },

  /** Jogos de uma categoria a partir do índice em memória. */
  categoryGames(slug) {
    return cache.index?.byCategory.get(slug) || [];
  },

  summary(id) {
    return cache.index?.byId.get(id) || null;
  },

  searchMap() {
    return cache.search || new Map();
  },
};

export default catalog;

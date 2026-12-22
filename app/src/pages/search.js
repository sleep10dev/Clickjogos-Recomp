/**
 * Página de busca: resultados em tempo real por nome e descrição.
 */

import { h, debounce, escapeHtml, formatNumber } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { searchGames, tokenize, normalize } from '../core/search.js';
import { paginatedGrid, availabilityFilter } from '../ui/sections.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { router } from '../core/router.js';

const SUGGESTIONS = ['corrida', 'puzzle', 'tiro', 'menina', 'futebol', 'lego', 'minecraft', 'sinuca'];

export async function renderSearch(root, { query }) {
  const { index, categories } = await catalog.ready();
  const initial = query.get('q') || '';
  const initialCategory = query.get('cat') || '';
  const state = { category: initialCategory, offlineOnly: false };
  document.title = initial ? `Busca: ${initial} — Click Jogos Reborn` : 'Buscar — Click Jogos Reborn';

  const input = h('input', {
    type: 'search',
    placeholder: 'Nome ou descrição do jogo…',
    value: initial,
    'aria-label': 'Buscar jogos por nome ou descrição',
    autocomplete: 'off',
    enterkeyhint: 'search',
  });

  const summary = h('div.search-summary');
  const results = h('div');
  const chips = h('div.search-suggestions');
  const filterRow = h('div.chip-row', { 'aria-label': 'Filtrar por categoria', role: 'group' });

  for (const term of SUGGESTIONS) {
    const chip = h('a.chip', { href: `#/busca?q=${encodeURIComponent(term)}` }, term);
    chips.append(chip);
  }

  const run = async (term) => {
    const trimmed = term.trim();
    if (!trimmed) {
      summary.replaceChildren(h('span', null, 'Digite pelo menos uma letra para buscar.'));
      results.replaceChildren(
        h('div.empty-state', null, [
          h('div.empty-state__icon', null, [icon('search', { size: 30 })]),
          h('h2', null, 'O que você quer jogar hoje?'),
          h('p', null, 'A busca cobre o nome e a descrição de todos os jogos do catálogo, sem precisar digitar acentos.'),
          h('div.search-suggestions', null, SUGGESTIONS.map((value) => h('a.chip', { href: `#/busca?q=${encodeURIComponent(value)}` }, value))),
        ]),
      );
      return;
    }

    let texts = new Map();
    try {
      summary.replaceChildren(h('span', null, 'Buscando…'));
      texts = await catalog.loadSearchText();
    } catch {
      summary.replaceChildren(h('span', null, 'Busca por descrição indisponível; mostrando resultados por nome.'));
    }

    const pool = state.category ? index.games.filter((game) => game.category === state.category) : index.games;
    const found = searchGames(pool, trimmed, { texts, limit: 300 });
    const filtered = state.offlineOnly ? found.filter((item) => catalog.isOfflineReady(item.game)) : found;
    const tokens = tokenize(trimmed);

    summary.replaceChildren(
      h('span', null, [h('strong', null, formatNumber(filtered.length)), filtered.length === 1 ? ' jogo encontrado' : ' jogos encontrados']),
      h('span', null, `para “${trimmed}”`),
      state.offlineOnly ? h('span.status-pill.status-pill--offline', null, [h('span.status-pill__dot'), 'Somente offline']) : null,
    );

    if (!filtered.length) {
      const similar = index.games
        .filter((game) => normalize(game.title).split(' ').some((word) => tokens.some((token) => word.startsWith(token.slice(0, 3)))))
        .slice(0, 12);
      results.replaceChildren(
        h('div.empty-state', null, [
          h('div.empty-state__icon', null, [icon('search', { size: 30 })]),
          h('h2', null, state.offlineOnly ? 'Nenhum jogo offline com esse termo' : 'Nenhum jogo encontrado'),
          h('p', null, state.offlineOnly
            ? 'O filtro “Disponível offline” só mostra jogos com pacote baixado na pasta games/. Desative o filtro para ver todos.'
            : 'Tente outro termo, use menos palavras ou navegue pelas categorias.'),
          h('div.empty-state__actions', null, [
            h('a.btn.btn--ghost', { href: '#/categorias' }, 'Ver categorias'),
            ...similar.slice(0, 1).map((game) => h('a.btn.btn--primary', { href: `#/jogo/${game.id}` }, `Tentar “${game.title}”`)),
          ]),
        ]),
        similar.length ? h('div', null, [h('h2.page-title', null, 'Talvez você procure'), paginatedGrid(similar, { pageSize: 12 })]) : null,
      );
    } else {
      results.replaceChildren(
        paginatedGrid(
          filtered.map((item) => item.game),
          {
            pageSize: 60,
            onFavoriteChange: (game, added) => toast(added ? `${game.title} nos favoritos` : `${game.title} removido dos favoritos`, { iconName: 'heart' }),
          },
        ),
      );
    }
  };

  const renderFilters = () => {
    filterRow.replaceChildren(
      h(`button.chip${state.category ? '' : '.is-active'}`, {
        type: 'button',
        onclick: () => {
          state.category = '';
          renderFilters();
          run(input.value);
          updateUrl(input.value);
        },
      }, ['Todas as categorias']),
    );
    for (const category of categories.slice(0, 14)) {
      const chip = h(`button.chip${state.category === category.slug ? '.is-active' : ''}`, {
        type: 'button',
        onclick: () => {
          state.category = state.category === category.slug ? '' : category.slug;
          renderFilters();
          run(input.value);
          updateUrl(input.value);
        },
      }, [category.name || category.slug, h('span.chip__count', null, category.gamesCount)]);
      filterRow.append(chip);
    }
  };

  const updateUrl = (term) => {
    const params = new URLSearchParams();
    if (term.trim()) params.set('q', term.trim());
    if (state.category) params.set('cat', state.category);
    const qs = params.toString();
    const next = qs ? `/busca?${qs}` : '/busca';
    if (`#${router.current().path}${router.current().query.toString() ? '?' + router.current().query.toString() : ''}` !== next) {
      router.navigate(next, { replace: true });
    }
  };

  const debounced = debounce((term) => {
    run(term);
    updateUrl(term);
  }, 220);

  input.addEventListener('input', () => debounced(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      debounced.cancel();
      run(input.value);
      updateUrl(input.value);
    }
  });

  root.replaceChildren(
    h('div.container', null, [
      h('div.search-head', null, [
        h('form.search-field', { role: 'search', onsubmit: (event) => event.preventDefault() }, [
          icon('search', { size: 20 }),
          input,
          h('button.search-field__clear', { type: 'button', 'aria-label': 'Limpar busca', onclick: () => {
            input.value = '';
            run('');
            updateUrl('');
            input.focus();
          } }, [icon('close', { size: 18 })]),
        ]),
      ]),
      chips,
      filterRow,
      summary,
      results,
    ]),
  );

  const availability = availabilityFilter(index.games, {
    onChange: (_list, { offlineOnly }) => {
      state.offlineOnly = offlineOnly;
      run(input.value);
    },
  });
  filterRow.after(availability.node);

  renderFilters();
  await run(initial);
  input.focus({ preventScroll: true });
}

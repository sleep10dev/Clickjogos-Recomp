/**
 * Página de categoria: descrição original, ordenação e grade paginada.
 */

import { h, formatNumber, sanitizeHtml } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { paginatedGrid, availabilityFilter } from '../ui/sections.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { renderNotFound } from './notfound.js';

const SORTS = {
  original: 'Ordem do catálogo',
  alpha: 'Nome (A–Z)',
  recent: 'Mais recentes',
};

function sortGames(games, mode) {
  const list = [...games];
  if (mode === 'alpha') return list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
  if (mode === 'recent') {
    return list.sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
  }
  return list;
}

export async function renderCategory(root, { slug }) {
  const [{ index }, categories] = await Promise.all([catalog.ready(), catalog.loadCategories()]);
  const category = categories.find((item) => item.slug === slug);
  const games = catalog.categoryGames(slug);

  if (!category && !games.length) return renderNotFound(root);

  const count = games.length || category?.gamesCount || 0;
  document.title = `${category?.name || slug} — Click Jogos Reborn`;

  const state = { sort: 'original', offlineOnly: false };

  const gridHolder = h('div');
  const countLabel = h('strong', null, formatNumber(count));

  const offlineEmpty = () =>
    h('div.empty-state', null, [
      h('div.empty-state__icon', null, [icon('download', { size: 30 })]),
      h('h2', null, 'Nenhum jogo desta categoria está offline ainda'),
      h('p', null, [
        'Os arquivos dos jogos precisam ser baixados e colocados em ',
        h('code', null, `games/${slug}/`),
        ' para abrirem sem internet. Enquanto isso, todos executam no portal de origem.',
      ]),
      h('div.empty-state__actions', null, [
        h('a.btn.btn--ghost', { href: '#/sobre' }, 'Entender o modo offline'),
        h('a.btn.btn--primary', { href: '#/busca?q=' }, 'Buscar jogos'),
      ]),
    ]);

  const renderGrid = () => {
    const base = state.offlineOnly ? games.filter((game) => catalog.isOfflineReady(game)) : games;
    if (!base.length && state.offlineOnly) {
      gridHolder.replaceChildren(offlineEmpty());
      return;
    }
    const sorted = sortGames(base, state.sort);
    gridHolder.replaceChildren(
      paginatedGrid(sorted, {
        pageSize: 60,
        onFavoriteChange: (game, added) => toast(added ? `${game.title} nos favoritos` : `${game.title} removido dos favoritos`, { iconName: 'heart' }),
        emptyNode: h('div.empty-state', null, [
          h('div.empty-state__icon', null, [icon('gamepad', { size: 30 })]),
          h('h2', null, 'Nenhum jogo nesta categoria'),
          h('p', null, 'O espelho não registrou jogos para esta categoria.'),
          h('a.btn.btn--ghost', { href: '#/categorias' }, 'Ver outras categorias'),
        ]),
      }),
    );
  };

  const sortSelect = h(
    'select.select',
    { 'aria-label': 'Ordenar jogos' },
    Object.entries(SORTS).map(([value, label]) => h('option', { value }, label)),
  );
  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    renderGrid();
  });

  const head = h('div.category-head', null, [
    category?.icon ? h('img.category-head__icon', { src: category.icon.startsWith('/') ? `./mirror${category.icon}` : category.icon, alt: '' }) : null,
    h('div.category-head__text', null, [
      h('h1', null, category?.name || slug),
      h('p', null, `${formatNumber(count)} jogos`),
    ]),
  ]);

  const description = category?.descriptionHtml
    ? h('div.collapse', null, [
        h('div.collapse__inner', null, [h('div', { html: sanitizeHtml(category.descriptionHtml) })]),
        h('button.collapse__toggle', { type: 'button', 'aria-label': 'Mostrar mais', onclick: (event) => {
          const box = event.currentTarget.closest('.collapse');
          box.classList.toggle('is-open');
          event.currentTarget.setAttribute('aria-label', box.classList.contains('is-open') ? 'Mostrar menos' : 'Mostrar mais');
        } }, [icon('chevronDown', { size: 18 })]),
      ])
    : null;

  const availability = availabilityFilter(games, {
    onChange: (_list, { offlineOnly }) => {
      state.offlineOnly = offlineOnly;
      renderGrid();
    },
  });

  const chipRow = h('div.chip-row', { 'aria-label': 'Outras categorias' });
  for (const item of categories.slice(0, 18)) {
    chipRow.append(
      h(`a.chip${item.slug === slug ? '.is-active' : ''}`, { href: `#/categoria/${item.slug}` }, [item.name || item.slug]),
    );
  }

  root.replaceChildren(
    h('div.container', null, [
      h('nav.breadcrumb', { 'aria-label': 'Você está em' }, [
        h('ol', null, [
          h('li', null, [h('a', { href: '#/' }, 'Principal')]),
          h('li', null, [h('span', null, category?.name || slug)]),
        ]),
      ]),
      head,
      description,
      chipRow,
      availability.node,
      h('div.category-tools', null, [
        h('span.category-tools__count', null, [countLabel, ' jogos encontrados']),
        h('span', { style: { flex: '1 1 auto' } }),
        sortSelect,
      ]),
      gridHolder,
    ]),
  );

  renderGrid();
}

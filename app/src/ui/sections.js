/**
 * Blocos de seção: título com seta laranja (padrão do site original),
 * trilho horizontal para a home e grade para páginas internas.
 */

import { h } from '../core/dom.js';
import { icon } from './icons.js';
import { gameCard, skeletonGrid } from './card.js';
import { catalog } from '../core/catalog.js';

export function sectionHeader(title, { href = null, strongPart = null, count = null } = {}) {
  const text = strongPart
    ? h('span', null, [document.createTextNode(title.replace(strongPart, '')), h('strong', null, strongPart)])
    : h('span', null, title);

  return h('div.section__head', null, [
    h('h2.section__title', null, [icon('chevronRight', { size: 18, stroke: 2.4 }), text, count !== null ? h('span', { style: { marginLeft: 'auto', fontSize: '12px', letterSpacing: '.04em', color: '#6b7079' } }, `${count}`) : null]),
    href
      ? h('a.section__more', { href, 'aria-label': `Ver todos — ${title}` }, ['Ver todos', icon('arrowRight', { size: 16 })])
      : null,
  ]);
}

/** Trilho horizontal com setas de navegação. */
export function sectionRail(title, games, options = {}) {
  const { href = null, count = null, onFavoriteChange = null } = options;
  const track = h(
    'div.rail__track',
    { role: 'list' },
    games.map((game) => h('div', { role: 'listitem' }, [gameCard(game, { onFavoriteChange })])),
  );

  const prev = h('button.rail__nav.rail__nav--prev', { type: 'button', 'aria-label': 'Anterior' }, [icon('chevronLeft', { size: 20 })]);
  const next = h('button.rail__nav.rail__nav--next', { type: 'button', 'aria-label': 'Próximo' }, [icon('chevronRight', { size: 20 })]);

  const step = () => Math.max(240, track.clientWidth * 0.8);
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));

  const sync = () => {
    prev.disabled = track.scrollLeft <= 4;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  };
  track.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  requestAnimationFrame(sync);

  return h('section.section', null, [sectionHeader(title, { href, count }), h('div.rail', null, [track, prev, next])]);
}

/** Grade paginada com carregamento incremental. */
export function paginatedGrid(allGames, options = {}) {
  const { pageSize = 60, onFavoriteChange = null, emptyNode = null } = options;
  const grid = h('div.game-grid');
  const sentinel = h('div.load-more__sentinel');
  const moreWrap = h('div.load-more');
  let rendered = 0;
  let observer = null;

  const loadNext = () => {
    const slice = allGames.slice(rendered, rendered + pageSize);
    if (!slice.length) return false;
    for (const game of slice) grid.append(gameCard(game, { onFavoriteChange }));
    rendered += slice.length;
    update();
    return true;
  };

  const update = () => {
    const hasMore = rendered < allGames.length;
    moreWrap.querySelector('button')?.remove();
    if (hasMore) {
      const btn = h('button.btn.btn--ghost', { type: 'button' }, [`Carregar mais (${allGames.length - rendered})`]);
      btn.addEventListener('click', () => {
        loadNext();
        btn.remove();
      });
      moreWrap.append(btn);
    }
  };

  if (!allGames.length && emptyNode) return emptyNode;

  loadNext();
  moreWrap.append(sentinel);

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadNext();
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(sentinel);
  }

  const node = h('div', null, [grid, moreWrap]);
  node.destroy = () => observer?.disconnect();
  node.setGames = (games) => {
    allGames = games;
    rendered = 0;
    grid.replaceChildren();
    loadNext();
    update();
  };
  return node;
}

export { skeletonGrid };

/**
 * Filtro de disponibilidade. Hoje o catálogo inteiro é remoto, então o estado
 * vazio explica a razão em vez de parecer um erro.
 */
export function availabilityFilter(games, { onChange = null } = {}) {
  const offline = catalog.offlineCount(games);
  const total = games.length;
  const state = { offlineOnly: false };

  const allChip = h('button.chip.is-active', { type: 'button' }, [`Todos (${total})`]);
  const offlineChip = h('button.chip', { type: 'button' }, [
    icon('check', { size: 14, stroke: 2.6 }),
    `Disponível offline (${offline})`,
  ]);

  const apply = (offlineOnly) => {
    state.offlineOnly = offlineOnly;
    allChip.classList.toggle('is-active', !offlineOnly);
    offlineChip.classList.toggle('is-active', offlineOnly);
    const list = offlineOnly ? games.filter((game) => catalog.isOfflineReady(game)) : games;
    onChange?.(list, { offlineOnly });
  };

  allChip.addEventListener('click', () => apply(false));
  offlineChip.addEventListener('click', () => apply(true));

  return {
    node: h('div.chip-row', { role: 'group', 'aria-label': 'Filtrar por disponibilidade' }, [allChip, offlineChip]),
    state,
  };
}

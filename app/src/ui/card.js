/**
 * Card de jogo — imagem 16:9, nome, botão de favorito e selo de disponibilidade.
 */

import { h } from '../core/dom.js';
import { icon } from './icons.js';
import { library } from '../core/store.js';

export function gameCard(game, options = {}) {
  const { onFavoriteChange = null, showBadge = true } = options;
  const href = `#/jogo/${game.id}`;
  const img = h('img', {
    src: game.thumbnailUrl || '',
    alt: '',
    loading: 'lazy',
    decoding: 'async',
    referrerpolicy: 'no-referrer',
  });
  const markLoaded = () => img.classList.add('is-loaded');
  img.addEventListener('load', markLoaded);
  img.addEventListener('error', () => {
    img.remove();
    thumb.classList.add('is-missing');
  });
  // Imagens em cache podem disparar "load" antes do listener ser anexado.
  if (img.complete && img.naturalWidth > 0) markLoaded();

  const thumb = h('a.game-card__thumb', { href, tabindex: -1, 'aria-hidden': 'true' }, [img]);

  if (game.thumbnail && !game.thumbnailUrl) {
    thumb.style.backgroundImage = `url("${game.thumbnail}")`;
  }

  const isFav = library.isFavorite(game.id);
  const favBtn = h(
    'button.game-card__fav',
    {
      type: 'button',
      'aria-pressed': String(isFav),
      'aria-label': isFav ? `Remover ${game.title} dos favoritos` : `Adicionar ${game.title} aos favoritos`,
      title: isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos',
      class: isFav ? 'is-on' : '',
      onclick: (event) => {
        event.preventDefault();
        event.stopPropagation();
        const added = library.toggleFavorite(game.id, game.title);
        favBtn.classList.toggle('is-on', added);
        favBtn.setAttribute('aria-pressed', String(added));
        favBtn.setAttribute('aria-label', added ? `Remover ${game.title} dos favoritos` : `Adicionar ${game.title} aos favoritos`);
        onFavoriteChange?.(game, added);
      },
    },
    [icon('heart', { size: 18 })],
  );

  const offlineMode = game.local?.path ? 'local' : game.platform ? 'remote' : 'none';
  const badge =
    showBadge && offlineMode === 'local'
      ? h('span.game-card__badge.game-card__badge--offline', null, [icon('check', { size: 12, stroke: 3 }), 'Offline'])
      : null;

  const card = h('article.game-card', { dataset: { gameId: game.id } }, [
    thumb,
    favBtn,
    badge,
    h('a.game-card__name', { href, title: game.title }, game.title),
  ]);

  return card;
}

/** Placeholder com o mesmo formato do card, usado enquanto o catálogo carrega. */
export function skeletonCard() {
  return h('div.game-card', null, [h('div.skeleton.skeleton-card'), h('div.skeleton', { style: { height: '14px', marginTop: '8px' } })]);
}

export function skeletonGrid(count = 12, className = 'game-grid') {
  return h(`div.${className}`, null, Array.from({ length: count }, () => skeletonCard()));
}

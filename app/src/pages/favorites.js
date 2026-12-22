/**
 * Favoritos: grade persistente com remoção imediata.
 */

import { h, formatNumber } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { library, subscribe, persistence } from '../core/store.js';
import { gameCard } from '../ui/card.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';

export async function renderFavorites(root) {
  const { index } = await catalog.ready();
  document.title = 'Favoritos — Click Jogos Reborn';

  const grid = h('div.game-grid');
  const countLabel = h('span.library-head__count');

  const paint = () => {
    const favorites = library.favorites();
    const games = favorites.map((item) => index.byId.get(item.id)).filter(Boolean);
    countLabel.textContent = `${formatNumber(games.length)} ${games.length === 1 ? 'jogo salvo' : 'jogos salvos'}`;

    if (!games.length) {
      grid.replaceChildren(
        h('div.empty-state', { style: { gridColumn: '1 / -1' } }, [
          h('div.empty-state__icon', null, [icon('heart', { size: 30 })]),
          h('h2', null, 'Nenhum favorito ainda'),
          h('p', null, 'Toque no coração de qualquer jogo para encontrá-lo aqui depois. A lista fica salva neste dispositivo.'),
          h('div.empty-state__actions', null, [
            h('a.btn.btn--primary', { href: '#/' }, 'Explorar catálogo'),
            h('a.btn.btn--ghost', { href: '#/categorias' }, 'Ver categorias'),
          ]),
        ]),
      );
      return;
    }

    grid.replaceChildren(
      ...games.map((game) =>
        gameCard(game, {
          onFavoriteChange: (_game, added) => {
            if (!added) paint();
          },
        }),
      ),
    );
  };

  const clearBtn = h('button.btn.btn--ghost.btn--sm', { type: 'button' }, [icon('trash', { size: 16 }), 'Limpar lista']);
  clearBtn.addEventListener('click', () => {
    if (!library.favorites().length) return;
    library.clearFavorites();
    paint();
    toast('Favoritos removidos', { iconName: 'trash' });
  });

  root.replaceChildren(
    h('div.container', null, [
      h('h1.page-title', null, 'Meus favoritos'),
      h('div.library-head', null, [
        countLabel,
        h('div.library-head__actions', null, [clearBtn]),
      ]),
      persistence.available
        ? null
        : h('div.notice', null, [icon('warning', { size: 18 }), h('div', null, 'O armazenamento local está bloqueado neste navegador, então os favoritos serão perdidos ao fechar a janela.')]),
      grid,
    ]),
  );

  paint();
  const unsubscribe = subscribe('favorites', paint);
  return () => unsubscribe();
}

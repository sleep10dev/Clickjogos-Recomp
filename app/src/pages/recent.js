/**
 * Jogados recentemente, com horário do último acesso e atalho para reabrir.
 */

import { h, formatNumber, relativeTime } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { library } from '../core/store.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';

export async function renderRecent(root) {
  const { index } = await catalog.ready();
  document.title = 'Jogados recentemente — Click Jogos Reborn';

  const recent = library.recent();
  const items = recent
    .map((item) => ({ entry: item, game: index.byId.get(item.id) }))
    .filter((item) => item.game);

  const clearBtn = h('button.btn.btn--ghost.btn--sm', { type: 'button' }, [icon('trash', { size: 16 }), 'Limpar histórico']);
  clearBtn.addEventListener('click', () => {
    if (!items.length) return;
    library.clearRecent();
    renderRecent(root);
    toast('Histórico limpo', { iconName: 'trash' });
  });

  const list = h('div.recent-list');
  for (const { entry, game } of items) {
    list.append(
      h('a.recent-item', { href: `#/jogo/${game.id}` }, [
        game.thumbnailUrl ? h('img', { src: game.thumbnailUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
        h('div.recent-item__body', null, [
          h('div.recent-item__title', null, game.title),
          h('div.recent-item__meta', null, `Jogado ${relativeTime(entry.playedAt)} · ${getCategoryName(index, game)}`),
        ]),
        icon('play', { size: 22 }),
      ]),
    );
  }

  root.replaceChildren(
    h('div.container', null, [
      h('h1.page-title', null, 'Jogados recentemente'),
      h('div.library-head', null, [
        h('span.library-head__count', null, `${formatNumber(items.length)} ${items.length === 1 ? 'jogo' : 'jogos'}`),
        h('div.library-head__actions', null, [clearBtn]),
      ]),
      items.length
        ? list
        : h('div.empty-state', null, [
            h('div.empty-state__icon', null, [icon('clock', { size: 30 })]),
            h('h2', null, 'Nada por aqui ainda'),
            h('p', null, 'Os jogos que você abrir aparecem nesta lista, com o horário do último acesso. Os dados ficam apenas neste dispositivo.'),
            h('div.empty-state__actions', null, [h('a.btn.btn--primary', { href: '#/' }, 'Escolher um jogo')]),
          ]),
    ]),
  );
}

function getCategoryName(index, game) {
  const slug = game.category || '';
  return slug.replace(/^jogos-/, '').replace(/-/g, ' ') || 'catálogo';
}

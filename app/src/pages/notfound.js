/**
 * Rota não encontrada.
 */

import { h } from '../core/dom.js';
import { icon } from '../ui/icons.js';

export function renderNotFound(root, { message = null } = {}) {
  document.title = 'Página não encontrada — Click Jogos Reborn';
  root.replaceChildren(
    h('div.container', null, [
      h('div.empty-state', { style: { paddingTop: '64px' } }, [
        h('div.empty-state__icon', null, [icon('warning', { size: 30 })]),
        h('h1', null, 'Não encontramos esta página'),
        h('p', null, message || 'O endereço pode ter mudado ou o jogo não faz parte do catálogo preservado.'),
        h('div.empty-state__actions', null, [
          h('a.btn.btn--primary', { href: '#/' }, 'Voltar ao início'),
          h('a.btn.btn--ghost', { href: '#/categorias' }, 'Ver categorias'),
          h('a.btn.btn--ghost', { href: '#/busca' }, 'Buscar um jogo'),
        ]),
      ]),
    ]),
  );
}

/**
 * Todas as categorias, com contagem real vinda do catálogo.
 */

import { h, formatNumber } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { icon } from '../ui/icons.js';

export async function renderCategories(root) {
  const [{ totals }, categories] = await Promise.all([catalog.ready(), catalog.loadCategories()]);
  document.title = 'Categorias — Click Jogos Reborn';

  const grid = h('div.category-grid');
  for (const category of categories) {
    grid.append(
      h('a.category-tile', { href: `#/categoria/${category.slug}` }, [
        category.icon ? h('img', { src: category.icon.startsWith('/') ? `./mirror${category.icon}` : category.icon, alt: '', loading: 'lazy' }) : h('span.category-tile__count', null, icon('grid', { size: 22 })),
        h('div', null, [
          h('div.category-tile__name', null, category.name || category.slug),
          h('div.category-tile__count', null, `${formatNumber(category.gamesCount)} jogos`),
        ]),
      ]),
    );
  }

  root.replaceChildren(
    h('div.container', null, [
      h('h1.page-title', null, 'Todas as categorias'),
      h('p', { style: { textAlign: 'center', color: '#6b7079', marginBottom: '18px' } },
        `${formatNumber(categories.length)} categorias · ${formatNumber(totals?.games || 0)} jogos preservados`),
      grid,
    ]),
  );
}

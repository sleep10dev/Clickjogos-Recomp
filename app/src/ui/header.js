/**
 * Cabeçalho fixo seguindo o padrão do Click Jogos: barra escura, marca à
 * esquerda (centralizada no mobile), busca à direita e atalhos de biblioteca.
 */

import { h } from '../core/dom.js';
import { icon } from './icons.js';
import { router } from '../core/router.js';
import { library, subscribe } from '../core/store.js';

const LOGO = './mirror/_cdn/cj.ibxk.com.br/2022/11/19/19172349458000.png';

export function mountHeader(root, { onOpenMenu }) {
  const brand = h('a.header__brand', { href: '#/', 'aria-label': 'Click Jogos Reborn — início' }, [
    h('img', { src: LOGO, alt: 'Click Jogos', width: 151, height: 56 }),
  ]);

  const input = h('input', {
    type: 'search',
    name: 'q',
    placeholder: 'O que você procura?',
    'aria-label': 'Buscar jogos',
    autocomplete: 'off',
  });

  const submit = (event) => {
    event?.preventDefault();
    const value = input.value.trim();
    router.navigate(value ? `/busca?q=${encodeURIComponent(value)}` : '/busca');
    closeMobileSearch();
  };

  const form = h('form.header__search', { role: 'search' }, [
    input,
    h('button', { type: 'submit', 'aria-label': 'Buscar' }, [icon('search', { size: 20 })]),
  ]);
  form.addEventListener('submit', submit);

  const openMobileSearch = () => {
    form.classList.add('is-open');
    input.focus();
    input.select();
  };

  const closeMobileSearch = () => {
    if (window.matchMedia('(max-width: 760px)').matches) {
      form.classList.remove('is-open');
    }
  };

  const menuBtn = h('button.header__menu', { type: 'button', 'aria-label': 'Abrir categorias', onclick: onOpenMenu }, [
    icon('menu', { size: 26 }),
  ]);

  const searchToggle = h(
    'button.header__icon-btn.header__search-toggle',
    { type: 'button', 'aria-label': 'Abrir busca', onclick: openMobileSearch },
    [icon('search', { size: 24 })],
  );

  const favCount = h('span.header__count', { hidden: true });
  const favLink = h('a.header__link', { href: '#/favoritos' }, [icon('heart', { size: 19 }), h('span', null, 'Favoritos'), favCount]);
  const recentLink = h('a.header__link', { href: '#/recentes' }, [icon('clock', { size: 19 }), h('span', null, 'Recentes')]);
  const categoriesLink = h('a.header__link', { href: '#/categorias' }, [icon('grid', { size: 19 }), h('span', null, 'Categorias')]);

  root.append(
    h('div.header__inner', null, [
      menuBtn,
      brand,
      h('div.header__actions', null, [categoriesLink, favLink, recentLink]),
      form,
      searchToggle,
    ]),
  );

  const syncFavorites = () => {
    const count = library.favorites().length;
    favCount.textContent = count > 99 ? '99+' : String(count);
    favCount.hidden = count === 0;
  };
  subscribe('favorites', syncFavorites);
  syncFavorites();

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMobileSearch();
  });

  return {
    update(route) {
      const path = route.path;
      for (const link of [favLink, recentLink, categoriesLink]) {
        link.classList.toggle('is-active', link.getAttribute('href') === `#${path}`);
      }
      if (path === '/busca') {
        const q = route.query.get('q') || '';
        if (document.activeElement !== input) input.value = q;
        if (window.matchMedia('(max-width: 760px)').matches && q && !form.classList.contains('is-open')) {
          form.classList.add('is-open');
        }
      } else if (document.activeElement !== input) {
        input.value = '';
      }
      closeMobileSearch();
    },
    focusSearch() {
      openMobileSearch();
    },
  };
}

export default mountHeader;

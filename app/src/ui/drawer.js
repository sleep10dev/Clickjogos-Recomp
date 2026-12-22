/**
 * Gaveta lateral de categorias. Funciona com mouse, toque e teclado
 * (Esc fecha, foco fica contido enquanto aberta).
 */

import { h } from '../core/dom.js';
import { icon } from './icons.js';
import { formatNumber } from '../core/dom.js';

const LOGO = './mirror/_cdn/cj.ibxk.com.br/2022/11/19/19172349458000.png';

let drawer = null;
let scrim = null;
let lastFocused = null;

function build(categories) {
  const list = h('nav.drawer__body', { 'aria-label': 'Categorias' });

  list.append(
    h('a.drawer__link', { href: '#/' }, ['Início']),
    h('p.drawer__label', null, 'Biblioteca'),
    h('a.drawer__link', { href: '#/favoritos' }, ['Favoritos']),
    h('a.drawer__link', { href: '#/recentes' }, ['Jogados recentemente']),
    h('a.drawer__link', { href: '#/categorias' }, ['Todas as categorias']),
    h('p.drawer__label', null, 'Categorias'),
  );

  for (const category of categories) {
    list.append(
      h('a.drawer__link', { href: `#/categoria/${category.slug}` }, [
        h('span', null, category.name || category.slug),
        h('small', null, formatNumber(category.gamesCount)),
      ]),
    );
  }

  list.append(h('p.drawer__label', null, 'Aplicativo'), h('a.drawer__link', { href: '#/config' }, ['Configurações']));

  return list;
}

export function openDrawer(categories) {
  closeDrawer();
  lastFocused = document.activeElement;

  scrim = h('div.drawer-scrim', { onclick: closeDrawer });
  drawer = h('aside.drawer', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu de categorias' }, [
    h('div.drawer__head', null, [
      h('a.drawer__brand', { href: '#/' }, [h('img', { src: LOGO, alt: 'Click Jogos' })]),
      h('button.drawer__close', { type: 'button', 'aria-label': 'Fechar menu', onclick: closeDrawer }, [icon('close', { size: 24 })]),
    ]),
    build(categories),
    h('div.drawer__foot', null, 'Click Jogos Reborn · catálogo preservado do Click Jogos'),
  ]);

  drawer.addEventListener('click', (event) => {
    if (event.target.closest('a')) closeDrawer();
  });

  document.body.append(scrim, drawer);
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => {
    scrim.classList.add('is-open');
    drawer.classList.add('is-open');
    drawer.querySelector('.drawer__close')?.focus();
  });

  document.addEventListener('keydown', onKeydown);
}

export function closeDrawer() {
  document.removeEventListener('keydown', onKeydown);
  if (!drawer) return;
  const node = drawer;
  const sc = scrim;
  drawer = null;
  scrim = null;
  node.classList.remove('is-open');
  sc?.classList.remove('is-open');
  document.body.style.overflow = '';
  setTimeout(() => {
    node.remove();
    sc?.remove();
  }, 260);
  if (lastFocused instanceof HTMLElement) lastFocused.focus({ preventScroll: true });
}

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeDrawer();
    return;
  }
  if (event.key !== 'Tab' || !drawer) return;
  const focusables = drawer.querySelectorAll('a[href], button:not([disabled])');
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

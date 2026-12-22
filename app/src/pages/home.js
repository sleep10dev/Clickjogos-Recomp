/**
 * Home: destaques (stories), banner rotativo, trilhos por categoria e
 * "continue jogando" a partir do histórico local.
 */

import { h } from '../core/dom.js';
import { catalog, assetUrl } from '../core/catalog.js';
import { sectionRail, skeletonGrid } from '../ui/sections.js';
import { library, settings } from '../core/store.js';
import { icon } from '../ui/icons.js';

const HERO_INTERVAL = 6500;

function storiesBlock(stories) {
  if (!stories?.length) return null;
  const track = h(
    'div.stories__track',
    { role: 'list' },
    stories
      .filter((story) => story.image && story.link)
      .map((story) =>
        h('div', { role: 'listitem' }, [
          h('a.story', { href: `#${story.link}` }, [
            h('span.story__ring', null, [h('img', { src: assetUrl(story.image), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })]),
            h('span.story__name', null, story.title || ''),
          ]),
        ]),
      ),
  );
  if (!track.children.length) return null;
  return h('section.stories', { 'aria-label': 'Destaques' }, [track]);
}

function heroBlock(banners, resolveHref) {
  const slides = (banners || []).filter((banner) => banner.image);
  if (!slides.length) return null;

  const viewport = h('div.hero__viewport');
  const dots = h('div.hero__dots');
  let index = 0;
  let timer = null;

  const nodes = slides.map((banner, i) => {
    const slide = h('div.hero__slide', { 'aria-hidden': 'true' }, [
      h('img', { src: assetUrl(banner.image), alt: banner.title || `Destaque ${i + 1}`, loading: i === 0 ? 'eager' : 'lazy', referrerpolicy: 'no-referrer' }),
      banner.title ? h('div.hero__caption', null, banner.title) : null,
    ]);
    const dot = h('button.hero__dot', { type: 'button', 'aria-label': `Ir para o destaque ${i + 1}` });
    dot.addEventListener('click', () => show(i));
    dots.append(dot);
    return { slide, dot, banner };
  });

  // Cada banner leva a um jogo ou categoria do catálogo local.
  viewport.addEventListener('click', (event) => {
    if (event.target.closest('.hero__controls')) return;
    const href = resolveHref(nodes[index].banner.link);
    if (href) window.location.hash = href;
  });

  function show(next) {
    index = (next + nodes.length) % nodes.length;
    nodes.forEach(({ slide, dot }, i) => {
      slide.classList.toggle('is-active', i === index);
      slide.setAttribute('aria-hidden', String(i !== index));
      dot.classList.toggle('is-active', i === index);
    });
    restart();
  }

  function restart() {
    clearInterval(timer);
    if (settings.get('heroAutoplay') && nodes.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => show(index + 1), HERO_INTERVAL);
    }
  }

  nodes.forEach(({ slide }) => viewport.append(slide));

  const prev = h('button.hero__arrow', { type: 'button', 'aria-label': 'Destaque anterior' }, [icon('chevronLeft', { size: 18 })]);
  const next = h('button.hero__arrow', { type: 'button', 'aria-label': 'Próximo destaque' }, [icon('chevronRight', { size: 18 })]);
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));

  // Arrastar horizontalmente (toque e mouse).
  let startX = null;
  viewport.addEventListener('pointerdown', (event) => {
    startX = event.clientX;
  });
  viewport.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const delta = event.clientX - startX;
    startX = null;
    if (Math.abs(delta) > 48) show(index + (delta < 0 ? 1 : -1));
  });

  const hero = h('section.hero', { 'aria-label': 'Destaques do catálogo', 'aria-roledescription': 'carrossel' }, [
    viewport,
    h('div.hero__controls', null, [prev, dots, next]),
  ]);

  show(0);
  hero.destroy = () => clearInterval(timer);
  return hero;
}

/** Converte um link do espelho em rota interna quando o jogo existe no catálogo. */
function makeResolver(index) {
  return (link) => {
    if (!link) return null;
    if (/^https?:/i.test(link)) return null;
    const clean = link.replace(/\/+$/, '').replace(/^\//, '');
    if (index.byId.has(clean)) return `#/jogo/${clean}`;
    if (link === '/' || link === '') return '#/';
    return `#${link.startsWith('/') ? link : '/' + link}`;
  };
}

export async function renderHome(root) {
  root.append(h('div.container', null, [skeletonGrid(6, 'rail__track')]));

  const { index, home } = await catalog.ready();
  const resolveHref = makeResolver(index);

  const frag = h('div.container');
  const stories = storiesBlock(home.stories);
  if (stories) frag.append(stories);

  const hero = heroBlock(home.banners, resolveHref);
  if (hero) frag.append(hero);

  const recent = library.recent().slice(0, 18);
  if (settings.get('showRecentRow') && recent.length) {
    const games = recent.map((item) => index.byId.get(item.id)).filter(Boolean);
    if (games.length) frag.append(sectionRail('Continue jogando', games, { href: '#/recentes' }));
  }

  let sectionsRendered = 0;

  for (const block of home.sections || []) {
    const games = (block.games || []).map((id) => index.byId.get(id)).filter(Boolean).slice(0, 20);
    if (games.length < 4) continue;
    const targetCategory =
      block.title && /jogos de/i.test(block.title)
        ? null
        : null;
    frag.append(sectionRail(block.title || 'Jogos', games, { href: targetCategory }));
    sectionsRendered += 1;
  }

  if (sectionsRendered < 3) {
    // O espelho pode não trazer a home; nesse caso monta trilhos a partir do catálogo.
    const newest = [...index.games]
      .filter((game) => game.publishedAt)
      .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
      .slice(0, 20);
    if (newest.length) frag.append(sectionRail('Lançamentos do catálogo', newest, { href: '#/categorias' }));
  }

  const topCategories = await catalog.loadCategories();
  for (const category of topCategories.slice(0, 6)) {
    const games = catalog.categoryGames(category.slug).slice(0, 20);
    if (games.length < 6) continue;
    frag.append(sectionRail(category.name || category.slug, games, { href: `#/categoria/${category.slug}`, count: category.gamesCount }));
  }

  frag.append(
    h('section.section', null, [
      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', margin: '26px 0 8px' } }, [
        h('a.btn.btn--dark', { href: '#/categorias' }, [icon('grid', { size: 18 }), 'Ver todas as categorias']),
        h('a.btn.btn--ghost', { href: '#/busca' }, [icon('search', { size: 18 }), 'Buscar no catálogo']),
      ]),
    ]),
  );

  root.replaceChildren(frag);
  document.title = 'Click Jogos Reborn — os melhores jogos online';
  return () => hero?.destroy?.();
}

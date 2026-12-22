/**
 * Página do jogo: capa executável, ficha técnica honesta e relacionados.
 */

import { h, sanitizeHtml, formatDate, relativeTime } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { library, subscribe } from '../core/store.js';
import { resolveSource, offlineClass, PLATFORM_LABELS } from '../core/sources.js';
import { createGameStage, createGameToolbar } from '../ui/player.js';
import { sectionRail } from '../ui/sections.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { renderNotFound } from './notfound.js';

function checkLabel(check) {
  if (check.state === 'ok') return 'Respondeu';
  const code = check.status ? ` (HTTP ${check.status})` : '';
  if (check.state === 'blocked') return `Bloqueou a incorporação${code}`;
  if (check.state === 'gone') return `Fora do ar${code}`;
  if (check.state === 'unreachable') return check.status ? `Não respondeu${code}` : 'Não respondeu';
  return `Falhou${code}`;
}

function detailRow(label, value) {
  if (!value) return null;
  return h('div.detail-card__row', null, [h('div.detail-card__label', null, label), h('div.detail-card__value', null, value)]);
}

export async function renderGame(root, { id }) {
  const game = await catalog.getGame(id);
  if (!game) return renderNotFound(root);

  const { index, categories } = await catalog.ready();
  await catalog.loadLocalGames();
  const refreshed = await catalog.getGame(id);
  const record = refreshed || game;

  document.title = `${record.title} — Click Jogos Reborn`;

  const source = resolveSource(record);
  let unsubscribe = null;

  const stageApi = createGameStage(record, source, {
    onPlay: () => {
      library.recordPlay(record.id, record.title);
    },
    onExit: () => {},
  });

  const toolbar = createGameToolbar(record, source, stageApi, {
    onFavoriteToggle: (added) => {
      toast(added ? `${record.title} nos favoritos` : `${record.title} removido dos favoritos`, { iconName: 'heart' });
      syncFavoriteClass(added);
    },
  });

  const favBtn = h('button.icon-btn', { type: 'button' }, [icon('heart', { size: 17 })]);
  const syncFavoriteClass = (isFav = library.isFavorite(record.id)) => {
    favBtn.classList.toggle('is-on', isFav);
    favBtn.setAttribute('aria-pressed', String(isFav));
    favBtn.replaceChildren(icon('heart', { size: 17 }), document.createTextNode(isFav ? 'Nos favoritos' : 'Favoritar'));
  };
  syncFavoriteClass();
  favBtn.addEventListener('click', () => {
    const added = library.toggleFavorite(record.id, record.title);
    syncFavoriteClass(added);
    toast(added ? `${record.title} nos favoritos` : `${record.title} removido dos favoritos`, { iconName: 'heart' });
  });
  unsubscribe = subscribe('favorites', () => syncFavoriteClass());

  const categoryName = record.category?.name || record.category?.slug || 'Jogos';
  const categorySlug = record.category?.slug;

  const description = record.descriptionHtml || record.description;
  const descriptionBlock = description
    ? h('div.collapse', { style: { marginTop: '20px' } }, [
        h('div.collapse__inner', null, [h('div', { html: sanitizeHtml(record.descriptionHtml || `<p>${record.description}</p>`) })]),
        h('button.collapse__toggle', { type: 'button', 'aria-label': 'Mostrar descrição completa', onclick: (event) => {
          const box = event.currentTarget.closest('.collapse');
          box.classList.toggle('is-open');
          event.currentTarget.setAttribute('aria-label', box.classList.contains('is-open') ? 'Mostrar menos' : 'Mostrar descrição completa');
        } }, [icon('chevronDown', { size: 18 })]),
      ])
    : h('div.notice.notice--info', null, [icon('info', { size: 18 }), h('div', null, 'O espelho não trouxe descrição para este jogo. Não adicionamos texto inventado.')]);

  const check = record.sourceCheck;
  const checkDate = catalog.sourcesGeneratedAt();
  const sourceBroken =
    check && ['gone', 'blocked', 'unreachable', 'error'].includes(check.state)
      ? h('div.notice.notice--danger', null, [
          icon('warning', { size: 18 }),
          h('div', null, [
            h('strong', null, 'A fonte original não respondeu na última verificação. '),
            check.state === 'gone'
              ? 'O portal devolveu erro 404 para este endereço — o jogo pode ter sido removido de lá. '
              : check.state === 'blocked'
                ? 'O portal recusa ser exibido dentro de outra página (X-Frame-Options). '
                : 'O endereço não respondeu. ',
            'Se a execução falhar, use “Abrir no navegador” ou coloque um pacote local em games/.',
            checkDate ? ` Verificado em ${formatDate(checkDate)}.` : null,
          ]),
        ])
      : null;

  const offlineNotice =
    source.mode === 'remote'
      ? h('div.notice', null, [
          icon('wifiOff', { size: 18 }),
          h('div', null, [
            h('strong', null, 'Este jogo ainda depende de internet. '),
            `Ele é servido por ${PLATFORM_LABELS[record.source?.platform] || 'um portal externo'} e não possui pacote local na pasta `,
            h('code', null, 'games/'),
            '. Assim que os arquivos forem baixados no formato de pacote, esta ficha passa a abrir offline automaticamente.',
          ]),
        ])
      : source.mode === 'local'
        ? h('div.notice.notice--info', null, [
            icon('check', { size: 18 }),
            h('div', null, [h('strong', null, 'Disponível offline. '), 'Este jogo está armazenado localmente e não precisa de conexão.']),
          ])
        : h('div.notice.notice--danger', null, [icon('warning', { size: 18 }), h('div', null, 'Esta ficha não registra endereço de execução.')]);

  const rating = record.rating
    ? h('div.rating-card', null, [
        h('span.rating-card__badge', { dataset: { rating: record.rating } }, String(record.rating)),
        h('span.rating-card__text', null, [
          h('span.rating-card__label', null, 'Classificação'),
          h('span.rating-card__value', null, record.ratingLabel || 'Indicativa'),
        ]),
      ])
    : null;

  const details = h('aside.game-info__aside', null, [
    h('div.detail-card', null, [
      detailRow('Fonte', source.platformLabel),
      detailRow('Formato', source.format === 'flash' ? 'Flash (SWF)' : source.format === 'html5' ? 'HTML5 (iframe)' : 'Desconhecido'),
      detailRow('Disponibilidade', source.offlineLabel),
      check ? detailRow('Última verificação da fonte', checkLabel(check)) : null,
      detailRow('Publicado em', formatDate(record.publishedAt)),
      detailRow('Atualizado', record.updatedAt ? relativeTime(record.updatedAt) : null),
      detailRow('Identificador', record.id),
      record.local?.path ? detailRow('Pacote local', record.local.path) : null,
    ]),
    h('div.detail-card', null, [
      h('div.detail-card__label', null, 'Preservação'),
      h('p', { style: { fontSize: '12.5px', lineHeight: '1.55', color: '#6b7079', marginTop: '4px' } },
        'Ficha reconstruída a partir da página original do Click Jogos. Nome, descrição e categoria não foram reescritos. Os direitos continuam com seus autores.'),
    ]),
  ]);

  const related = catalog
    .categoryGames(categorySlug || '')
    .filter((item) => item.id !== record.id)
    .slice(0, 20);

  root.replaceChildren(
    h('div.container', null, [
      h('nav.breadcrumb', { 'aria-label': 'Você está em' }, [
        h('ol', null, [
          h('li', null, [h('a', { href: '#/' }, 'Principal')]),
          categorySlug ? h('li', null, [h('a', { href: `#/categoria/${categorySlug}` }, categoryName)]) : null,
          h('li', null, [h('span', { 'aria-current': 'page' }, record.title)]),
        ]),
      ]),
      h('div.game-page__head', null, [
        h('h1.game-page__title', null, record.title),
        h('div.game-page__meta', null, [
          h('span.status-pill ' + offlineClass(source.offlineStatus), null, [h('span.status-pill__dot'), source.offlineLabel]),
        ]),
      ]),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' } }, [
        h('button.icon-btn', {
          type: 'button',
          onclick: () => {
            if (window.history.length > 1) window.history.back();
            else window.location.hash = categorySlug ? `#/categoria/${categorySlug}` : '#/';
          },
        }, [icon('chevronLeft', { size: 16 }), 'Voltar']),
        categorySlug ? h('a.icon-btn', { href: `#/categoria/${categorySlug}` }, [icon('grid', { size: 16 }), categoryName]) : null,
      ]),
      stageApi.node,
      toolbar,
      h('div.game-info', null, [
        h('div', null, [sourceBroken, offlineNotice, descriptionBlock, rating]),
        details,
      ]),
      related.length >= 4 ? sectionRail('Jogos relacionados', related, { href: categorySlug ? `#/categoria/${categorySlug}` : null }) : null,
      h('p', { style: { fontSize: '12px', color: '#8a8f98', marginTop: '18px' } },
        `Registro original: ${record.mirroredPage || '—'} · ${PLATFORM_LABELS[record.source?.platform] || 'fonte não identificada'}`),
    ]),
  );

  return () => {
    unsubscribe?.();
    stageApi.destroy();
  };
}

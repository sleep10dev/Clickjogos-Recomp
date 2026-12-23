/**
 * Configurações e diagnóstico: armazenamento, catálogo, pacotes locais e offline.
 */

import { h, formatNumber, formatDate } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { settings, library, persistence, subscribe } from '../core/store.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';

function switchRow(title, description, key, onToggle) {
  const all = settings.all();
  const btn = h('button.switch', {
    type: 'button',
    role: 'switch',
    'aria-checked': String(Boolean(all[key])),
    'aria-label': title,
  });
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(next));
    settings.set(key, next);
    onToggle?.(next);
  });
  return h('div.settings-row', null, [
    h('div.settings-row__text', null, [h('div.settings-row__title', null, title), h('div.settings-row__desc', null, description)]),
    btn,
  ]);
}

export async function renderSettings(root) {
  document.title = 'Configurações — Click Jogos Reborn';
  const { index } = await catalog.ready();
  const totals = index.totals;
  const localGames = await catalog.loadLocalGames();
  const localCount = Object.keys(localGames || {}).length;
  const categories = await catalog.loadCategories();

  const shell = typeof window !== 'undefined' ? window.clickjogos : null;
  const localCountLabel = h('strong', null, formatNumber(localCount));

  const rescanBtn = h('button.btn.btn--ghost.btn--sm', { type: 'button' }, [icon('reload', { size: 16 }), 'Procurar pacotes']);
  rescanBtn.addEventListener('click', async () => {
    rescanBtn.disabled = true;
    try {
      const found = await catalog.refreshLocal();
      const total = Object.keys(found || {}).length;
      localCountLabel.textContent = formatNumber(total);
      toast(total ? `${formatNumber(total)} pacote(s) local(is) encontrados` : 'Nenhum pacote novo encontrado', { iconName: 'download' });
    } catch (error) {
      toast('Não foi possível reler a pasta games/', { iconName: 'warning' });
      console.warn('[settings] rescan falhou', error);
    } finally {
      rescanBtn.disabled = false;
    }
  });

  const openFolderBtn = shell?.openGamesFolder
    ? h('button.btn.btn--ghost.btn--sm', { type: 'button' }, [icon('download', { size: 16 }), 'Abrir pasta de jogos'])
    : null;
  openFolderBtn?.addEventListener('click', () => shell.openGamesFolder());

  const clearBtn = h('button.btn.btn--ghost.btn--sm', { type: 'button' }, [icon('trash', { size: 16 }), 'Apagar dados locais']);
  clearBtn.addEventListener('click', () => {
    library.clearFavorites();
    library.clearRecent();
    toast('Favoritos e histórico apagados', { iconName: 'trash' });
  });

  const offlineBox = h('div.notice.notice--info', null, [
    icon('info', { size: 18 }),
    h('div', null, [
      h('strong', null, 'Offline hoje: '),
      `${formatNumber(totals?.games || 0)} fichas e ${formatNumber((totals?.games || 0) - (totals?.withoutThumbnail || 0))} capas ficam no dispositivo; `,
      localCount
        ? `${formatNumber(localCount)} jogos têm pacote local e abrem sem internet.`
        : 'nenhum jogo tem pacote local ainda, então todos precisam de conexão para executar.',
      ' A interface, a busca, as categorias, os favoritos e o histórico funcionam sem internet.',
    ]),
  ]);

  root.replaceChildren(
    h('div.container', null, [
      h('h1.page-title', null, 'Configurações'),
      h('div.settings-stats', null, [
        h('div.stat', null, [h('div.stat__value', null, formatNumber(totals?.games || 0)), h('div.stat__label', null, 'jogos no catálogo')]),
        h('div.stat', null, [h('div.stat__value', null, formatNumber(categories.length)), h('div.stat__label', null, 'categorias')]),
        h('div.stat', null, [h('div.stat__value', null, localCountLabel), h('div.stat__label', null, 'pacotes locais')]),
        h('div.stat', null, [h('div.stat__value', null, formatNumber(library.favorites().length)), h('div.stat__label', null, 'favoritos')]),
      ]),
      offlineBox,
      h('div.settings-list', null, [
        switchRow('Controles na tela', 'Mostra D-pad e botões nos jogos que dependem de teclado. Vale para o app Android e para pacotes locais.', 'onScreenControls'),
        switchRow('Manter a tela ligada', 'Evita que o aparelho apague a tela durante a partida.', 'keepAwake'),
        switchRow('Selo de plataforma nos cards', 'Mostra um selo quando o jogo já está disponível offline.', 'showPlatformBadges'),
        switchRow('Banner automático na home', 'Alterna os destaques da página inicial sozinho.', 'heroAutoplay'),
        switchRow('Mostrar “Continue jogando”', 'Exibe seus últimos jogos direto na home.', 'showRecentRow'),
        h('div.settings-row', null, [
          h('div.settings-row__text', null, [
            h('div.settings-row__title', null, 'Pacotes de jogos (offline)'),
            h('div.settings-row__desc', null, shell?.getLocalGames
              ? 'Coloque cada jogo em games/<categoria>/<slug>/ e use “Procurar pacotes”. A pasta de dados do aplicativo já vem criada.'
              : 'Coloque os jogos em games/<categoria>/<slug>/ e rode "npm run local-games" antes de gerar a build.'),
          ]),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, [rescanBtn, openFolderBtn]),
        ]),
        h('div.settings-row', null, [
          h('div.settings-row__text', null, [
            h('div.settings-row__title', null, 'Armazenamento local'),
            h('div.settings-row__desc', null, persistence.available
              ? 'Favoritos, histórico e preferências ficam salvos neste dispositivo (localStorage).'
              : 'Indisponível neste navegador: os dados ficam apenas na memória desta sessão.'),
          ]),
          clearBtn,
        ]),
        h('div.settings-row', null, [
          h('div.settings-row__text', null, [
            h('div.settings-row__title', null, 'Catálogo'),
            h('div.settings-row__desc', null, `Gerado em ${formatDate(index?.generatedAt)} a partir do espelho. Fichas sem descrição: ${formatNumber(totals?.withoutDescription || 0)} · sem capa: ${formatNumber(totals?.withoutThumbnail || 0)}.`),
          ]),
        ]),
      ]),
      h('div', { style: { marginTop: '22px' } }, [
        h('a.btn.btn--ghost', { href: '#/sobre' }, [icon('info', { size: 17 }), 'Sobre o projeto e direitos']),
      ]),
    ]),
  );

  const unsubscribe = subscribe('settings', () => {});
  return () => unsubscribe();
}

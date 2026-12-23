/**
 * Palco do jogo: capa, botão "Jogar", carregamento, erros e tela cheia.
 *
 * Regras:
 *  - nada é carregado antes do clique (sem iframes ativos na abertura);
 *  - carregamento infinito nunca acontece: há sempre um estado final;
 *  - jogos remotos avisam que dependem de conexão;
 *  - pacotes locais (HTML5 ou SWF) rodam sem internet.
 */

import { h, clear } from '../core/dom.js';
import { icon } from './icons.js';
import { library, settings } from '../core/store.js';
import { isOnline } from '../core/sources.js';
import { catalog } from '../core/catalog.js';
import { resolveControls, buildProfile } from '../core/controls.js';
import { canUseGamepad, createGamepad } from './gamepad.js';
import { keepAwake } from '../core/native.js';

const LOAD_TIMEOUT_MS = 25000;

let rufflePromise = null;

/** Carrega o Ruffle sob demanda (só quando um pacote Flash é aberto). */
function loadRuffle() {
  if (window.RufflePlayer) return Promise.resolve(window.RufflePlayer);
  if (rufflePromise) return rufflePromise;
  rufflePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './vendor/ruffle/ruffle.js';
    script.async = true;
    script.onload = () => {
      if (window.RufflePlayer) {
        window.RufflePlayer.config = {
          autoplay: 'on',
          unmuteOverlay: 'hidden',
          contextMenu: 'rightClickOnly',
          letterbox: 'on',
          scale: 'showAll',
          splashScreen: false,
          allowScriptAccess: false,
          allowNetworking: 'internal',
        };
        resolve(window.RufflePlayer);
      } else {
        reject(new Error('Ruffle carregado sem expor a API.'));
      }
    };
    script.onerror = () => reject(new Error('Ruffle não encontrado em ./vendor/ruffle/ruffle.js'));
    document.head.append(script);
  });
  return rufflePromise;
}

function enterFullscreen(node) {
  const request = node.requestFullscreen || node.webkitRequestFullscreen || node.msRequestFullscreen;
  if (request) {
    request.call(node).catch(() => toggleTheater(node, true));
  } else {
    toggleTheater(node, true);
  }
}

function exitFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  } else if (document.webkitFullscreenElement) {
    document.webkitExitFullscreen?.();
  }
}

function toggleTheater(node, on) {
  node.classList.toggle('is-theater', on);
  document.body.classList.toggle('is-theater-mode', on);
  document.body.classList.toggle('is-playing', on);
}

export function createGameStage(game, source, { onPlay = null, onExit = null, sourceCheck = null } = {}) {
  const stage = h('div.game-stage', { id: 'palco-jogo' });
  const cover = game.thumbnailUrl
    ? h('img.game-stage__cover', {
        src: game.thumbnailUrl,
        alt: '',
        referrerpolicy: 'no-referrer',
        onerror: (event) => event.target.remove(),
      })
    : null;

  const playButton = h('button.play-panel__btn.play-panel__btn--pulse', { type: 'button', id: 'btn-jogar' }, [
    icon('play', { size: 26 }),
    'Jogar',
  ]);

  const panelText =
    source.mode === 'local'
      ? source.format === 'flash'
        ? 'Pacote Flash local executado no Ruffle.'
        : 'Pacote local: funciona sem internet.'
      : source.mode === 'remote'
        ? isOnline()
          ? 'Este jogo roda no servidor original.'
          : 'Sem conexão: este jogo ainda não está disponível offline.'
        : 'Esta ficha não registra endereço de execução.';

  const overlay = h('div.game-stage__overlay', null, [
    h('div.play-panel', null, [
      h('p.play-panel__title', null, source.mode === 'none' ? 'Jogo indisponível' : 'Pronto para jogar?'),
      h('p.play-panel__text', null, source.mode === 'none' ? 'Não há um endereço de execução registrado para este jogo.' : panelText),
      source.mode !== 'none' ? playButton : null,
      h('p.play-panel__hint', null, source.mode === 'remote' ? 'Requer conexão com a internet' : source.mode === 'local' ? 'Disponível offline' : ''),
    ]),
  ]);

  if (cover) stage.append(cover);
  stage.append(overlay);

  let state = 'idle';
  let iframe = null;
  let timeoutId = null;
  let cleanupLoad = null;
  let pad = null;
  let padPending = false;

  /** Perfil de controles do jogo (ou um padrão quando a ficha não descreve teclas). */
  async function padProfile() {
    const map = await catalog.loadControls();
    const found = resolveControls(game, map);
    if (found) return found;
    return { ...buildProfile(['Left', 'Right', 'Up', 'Down', 'Space']), keys: [], confidence: 'manual' };
  }

  /** Monta os controles na tela quando a tecla tem como chegar ao jogo. */
  async function mountPad() {
    if (pad || padPending) return pad;
    if (!settings.get('onScreenControls')) return null;
    if (!canUseGamepad(stage)) return null;
    padPending = true;
    try {
      const profile = await padProfile();
      if (state === 'idle' || !stage.isConnected) return null;
      pad?.destroy();
      pad = createGamepad({
        game,
        profile,
        host: stage,
        onChange: (visible) => {
          stage.dispatchEvent(new CustomEvent('cj:pad-change', { detail: { visible }, bubbles: true }));
        },
      });
      return pad;
    } finally {
      padPending = false;
    }
  }

  function destroyPad() {
    pad?.destroy();
    pad = null;
  }

  function showLoading(message = 'Carregando o jogo…') {
    hideLoading();
    const node = h('div.game-stage__loading', { id: 'estado-carregando' }, [
      h('div.spinner', { 'aria-hidden': 'true' }),
      h('p', null, message),
      h('p', { style: { fontSize: '12px', color: '#8b91a0' } }, 'Se demorar muito, use os botões abaixo.'),
      h('div.game-stage__error-actions', null, [
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => showError('demorou') }, ['Cancelar']),
      ]),
    ]);
    node.dataset.role = 'loading';
    stage.append(node);
    return node;
  }

  function hideLoading() {
    stage.querySelector('[data-role="loading"]')?.remove();
  }

  function showError(reason = 'falhou') {
    state = 'error';
    hideLoading();
    cleanupLoad?.();
    document.body.classList.remove('is-playing');
    const cameFromOffline = reason === 'offline' || (source.mode === 'remote' && !isOnline());
    const messages = {
      offline: ['Sem conexão com a internet', 'Este jogo é servido por um portal externo e ainda não tem pacote local.'],
      demorou: ['O jogo demorou demais para responder', 'O servidor original pode estar indisponível ou bloqueando a incorporação.'],
      falhou: ['Não foi possível carregar o jogo', 'A tela de jogo não respondeu. Isso costuma acontecer quando o portal bloqueia iframes ou está fora do ar.'],
      ruffle: ['Ruffle não está disponível', 'Este pacote é um SWF. Copie o Ruffle para ./vendor/ruffle (veja a documentação) para executá-lo.'],
      package: ['Pacote local não encontrado', 'A pasta do jogo não foi localizada em ./games.'],
    };
    const [title, text] = messages[reason] || messages.falhou;

    const error = h('div.game-stage__error', { role: 'alert' }, [
      h('div.error-state__icon', null, [icon(reason === 'offline' ? 'wifiOff' : 'warning', { size: 30 })]),
      h('h2', null, title),
      h('p', null, text),
      h('ul', null, [
        h('li', null, `Fonte: ${source.platformLabel || 'desconhecida'}`),
        h('li', null, `Disponibilidade: ${source.offlineLabel}`),
        source.mode === 'local' ? h('li', null, `Caminho: ${game.local?.path || '—'}`) : null,
      ]),
      h('div.game-stage__error-actions', null, [
        h('button.btn.btn--primary.btn--sm', {
          type: 'button',
          onclick: () => {
            if (source.mode === 'remote' && !isOnline()) return showError('offline');
            start(true);
          },
        }, [icon('reload', { size: 16 }), 'Tentar novamente']),
        source.mode === 'remote'
          ? h('a.btn.btn--ghost.btn--sm', { href: source.embedUrl, target: '_blank', rel: 'noopener noreferrer' }, [
              icon('external', { size: 16 }),
              'Abrir no navegador',
            ])
          : null,
        h('button.btn.btn--ghost.btn--sm', { type: 'button', onclick: () => stop() }, ['Voltar à capa']),
      ]),
    ]);

    stage.querySelector('.game-stage__error')?.remove();
    stage.append(error);
    iframe = null;
  }

  function createIframe(url) {
    const frame = h('iframe', {
      src: url,
      title: game.title,
      allow: 'autoplay; fullscreen; gamepad; accelerometer; gyroscope; clipboard-write; encrypted-media; picture-in-picture',
      allowfullscreen: true,
      referrerpolicy: 'strict-origin-when-cross-origin',
      loading: 'eager',
    });
    if (source.mode === 'local') {
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-pointer-lock allow-modals allow-orientation-lock allow-downloads');
    }
    return frame;
  }

  async function mountFlash(url) {
    try {
      const ruffle = await loadRuffle();
      const player = ruffle.newest().createPlayer();
      player.style.width = '100%';
      player.style.height = '100%';
      player.style.display = 'block';
      player.dataset.swf = url;
      stage.append(player);
      // A API do Ruffle exige load() explícito: só o atributo src não inicia o player.
      const loaded = player.load({ url });
      if (loaded && typeof loaded.then === 'function') {
        await loaded;
      }
      hideLoading();
      state = 'ready';
      stage.classList.add('is-playing');
    } catch (error) {
      console.warn('[player] ruffle', error);
      showError('ruffle');
    }
  }

  function start(isRetry = false) {
    if (state === 'loading') return;
    state = 'loading';
    overlay.remove();
    stage.querySelector('.game-stage__error')?.remove();
    document.body.classList.add('is-playing');
    onPlay?.(game, source);
    if (settings.get('keepAwake')) keepAwake(true);
    mountPad();

    if (source.mode === 'none') {
      showError('falhou');
      return;
    }
    if (source.mode === 'remote' && !isOnline()) {
      state = 'idle';
      showError('offline');
      return;
    }

    showLoading(isRetry ? 'Tentando novamente…' : 'Carregando o jogo…');

    if (source.format === 'flash' && source.mode === 'local') {
      mountFlash(source.url);
      return;
    }

    iframe = createIframe(source.url);
    const finish = () => {
      if (state !== 'loading') return;
      state = 'ready';
      clearTimeout(timeoutId);
      hideLoading();
    };
    iframe.addEventListener('load', finish);
    iframe.addEventListener('error', () => showError('falhou'));
    stage.append(iframe);
    timeoutId = setTimeout(() => {
      if (state === 'loading') showError('demorou');
    }, LOAD_TIMEOUT_MS);
  }

  function stop() {
    clearTimeout(timeoutId);
    cleanupLoad?.();
    iframe?.remove();
    iframe = null;
    stage.querySelectorAll('ruffle-player').forEach((node) => node.remove());
    destroyPad();
    keepAwake(false);
    hideLoading();
    stage.querySelector('.game-stage__error')?.remove();
    state = 'idle';
    document.body.classList.remove('is-playing');
    if (!stage.querySelector('.game-stage__overlay')) stage.append(overlay);
    overlay.querySelectorAll('.play-panel__btn--pulse').forEach((node) => node.classList.add('play-panel__btn--pulse'));
  }

  playButton.addEventListener('click', () => start());

  const stageApi = {
    node: stage,
    play: start,
    stop,
    destroy() {
      clearTimeout(timeoutId);
      cleanupLoad?.();
      destroyPad();
      keepAwake(false);
      iframe?.remove();
      document.body.classList.remove('is-playing');
      document.body.classList.remove('is-theater-mode');
      exitFullscreen();
    },
    /** Alterna os controles na tela e devolve o estado final. */
    async togglePad() {
      const current = pad || (await mountPad());
      if (!current) return null;
      return current.toggle();
    },
    canUsePad() {
      return canUseGamepad(stage) && Boolean(settings.get('onScreenControls'));
    },
    get pad() {
      return pad;
    },
    get state() {
      return state;
    },
  };

  return stageApi;
}

/** Barra de ferramentas do jogo: tela cheia, favorito, reiniciar. */
export function createGameToolbar(game, source, stageApi, { onFavoriteToggle = null } = {}) {
  const expandBtn = h('button.icon-btn', { type: 'button' }, [icon('expand', { size: 17 }), 'Tela cheia']);
  const padBtn = stageApi.canUsePad?.()
    ? h('button.icon-btn', { type: 'button', 'data-action': 'pad', 'aria-pressed': 'false' }, [
        icon('gamepad', { size: 17 }),
        'Controles',
      ])
    : null;
  const restartBtn = h('button.icon-btn', { type: 'button' }, [icon('reload', { size: 17 }), 'Reiniciar']);
  const isFav = library.isFavorite(game.id);
  const favBtn = h('button.icon-btn', { type: 'button', 'aria-pressed': String(isFav), class: isFav ? 'is-on' : '' }, [
    icon('heart', { size: 17 }),
    isFav ? 'Nos favoritos' : 'Favoritar',
  ]);

  expandBtn.addEventListener('click', () => {
    if (!stageApi.state || stageApi.state === 'idle') {
      stageApi.play();
    }
    enterFullscreen(stageApi.node);
  });

  if (padBtn) {
    const syncPad = (visible) => {
      padBtn.classList.toggle('is-on', Boolean(visible));
      padBtn.setAttribute('aria-pressed', String(Boolean(visible)));
    };
    padBtn.addEventListener('click', async () => {
      if (stageApi.state === 'idle') stageApi.play();
      const visible = await stageApi.togglePad();
      syncPad(visible);
    });
    stageApi.node.addEventListener('cj:pad-change', (event) => syncPad(event.detail?.visible));
  }

  restartBtn.addEventListener('click', () => {
    stageApi.stop();
    stageApi.play();
  });

  favBtn.addEventListener('click', () => {
    const added = library.toggleFavorite(game.id, game.title);
    favBtn.classList.toggle('is-on', added);
    favBtn.setAttribute('aria-pressed', String(added));
    favBtn.lastChild.textContent = added ? 'Nos favoritos' : 'Favoritar';
    onFavoriteToggle?.(added);
  });

  const theaterClose = h('button.theater-close', { type: 'button' }, [icon('collapse', { size: 17 }), 'Sair da tela cheia']);
  theaterClose.addEventListener('click', () => {
    exitFullscreen();
    if (stageApi.node.classList.contains('is-theater')) toggleTheater(stageApi.node, false);
  });

  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement);
    document.body.classList.toggle('is-playing', full);
    if (!full) document.body.classList.remove('is-theater-mode');
  });

  return h('div.game-toolbar', null, [
    expandBtn,
    padBtn,
    restartBtn,
    h('span.game-toolbar__spacer'),
    favBtn,
    theaterClose,
  ]);
}

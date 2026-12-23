/**
 * Controles na tela para jogos que dependem de teclado.
 *
 * Regras:
 *  - aparece apenas quando o jogo tem perfil em `data/controls.json` e quando a
 *    tecla tem como chegar ao jogo (app Android ou pacote local);
 *  - cada botão tem ponteiro próprio, então direção + ação funcionam juntas;
 *  - nenhuma tecla fica presa: tudo é solto ao perder foco, trocar de aba ou
 *    esconder os controles;
 *  - o desktop continua igual: sem ponte nativa e sem pacote local, nada é criado.
 */

import { h } from '../core/dom.js';
import { KEY_DEFS } from '../core/controls.js';
import storage from '../core/storage.js';
import { isNativeApp, sendKey } from '../core/native.js';

const NO_DOM_PREFIX = 'Controles na tela';

/** Preferências por jogo: 'on' | 'off'. O padrão vem das configurações. */
function readPrefs() {
  const value = storage.read('pads', {});
  return value && typeof value === 'object' ? value : {};
}

function writePref(gameId, state) {
  const prefs = readPrefs();
  if (state === null) delete prefs[gameId];
  else prefs[gameId] = state;
  storage.write('pads', prefs);
}

function gamePref(gameId) {
  const prefs = readPrefs();
  return prefs[gameId] === 'on' || prefs[gameId] === 'off' ? prefs[gameId] : null;
}

function playerElement(host) {
  return host?.querySelector('ruffle-player') || host?.querySelector('canvas');
}

function sameOriginFrame(host) {
  const frame = host?.querySelector('iframe');
  if (!frame) return null;
  try {
    // Lança quando o iframe é de outra origem.
    return frame.contentWindow && frame.contentDocument ? frame : null;
  } catch {
    return null;
  }
}

/** Dispara um KeyboardEvent completo (key, code, keyCode, which) no alvo certo. */
function dispatchDom(host, desc, down) {
  let target = null;
  const ruffle = playerElement(host);
  const frame = sameOriginFrame(host);
  if (ruffle) target = ruffle;
  else if (frame) target = frame.contentWindow || frame.contentDocument;
  else target = document;

  let event;
  try {
    event = new KeyboardEvent(down ? 'keydown' : 'keyup', {
      key: desc.key,
      code: desc.code,
      location: desc.location || 0,
      bubbles: true,
      cancelable: true,
      view: window,
    });
  } catch {
    return;
  }
  try {
    Object.defineProperty(event, 'keyCode', { get: () => desc.keyCode });
    Object.defineProperty(event, 'which', { get: () => desc.keyCode });
    Object.defineProperty(event, 'charCode', { get: () => (down && desc.key.length === 1 ? desc.keyCode : 0) });
  } catch {
    /* navegadores antigos: keyCode é só um extra */
  }
  try {
    target.dispatchEvent(event);
  } catch {
    document.dispatchEvent(event);
  }
}

function canSendKeys(host, native) {
  if (native) return true;
  return Boolean(playerElement(host) || sameOriginFrame(host));
}

function iconLabel(name) {
  const def = KEY_DEFS[name];
  if (!def) return name;
  if (['Up', 'Down', 'Left', 'Right'].includes(name)) return def.label;
  return def.label;
}

/**
 * Cria o pad no palco do jogo.
 * @returns {{node: HTMLElement, show: Function, hide: Function, toggle: Function, destroy: Function, visible: () => boolean, layout: string}}
 */
export function createGamepad({ game, profile, host, onChange = null }) {
  const native = isNativeApp();
  const pressed = new Map(); // key → nº de ponteiros segurando
  const node = h('div.gamepad', { 'data-layout': profile.layout, role: 'group', 'aria-label': 'Controles na tela' });

  function emit(key, down) {
    const desc = KEY_DEFS[key];
    if (!desc) return;
    if (native) {
      sendKey(desc.android, down);
      return;
    }
    dispatchDom(host, desc, down);
  }

  function press(key) {
    pressed.set(key, (pressed.get(key) || 0) + 1);
    if (pressed.get(key) === 1) emit(key, true);
  }

  function release(key) {
    const count = pressed.get(key) || 0;
    if (!count) return;
    if (count === 1) {
      pressed.delete(key);
      emit(key, false);
    } else {
      pressed.set(key, count - 1);
    }
  }

  function releaseAll() {
    for (const key of [...pressed.keys()]) {
      pressed.delete(key);
      emit(key, false);
    }
    node.querySelectorAll('.gamepad__btn.is-down').forEach((btn) => btn.classList.remove('is-down'));
  }

  function bindButton(element, key) {
    element.dataset.key = key;
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', `Tecla ${KEY_DEFS[key]?.label || key}`);

    const down = (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      element.classList.add('is-down');
      press(key);
      if (element.setPointerCapture && event?.pointerId != null) {
        try {
          element.setPointerCapture(event.pointerId);
        } catch {
          /* ignore */
        }
      }
    };
    const up = (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      element.classList.remove('is-down');
      release(key);
    };

    if (window.PointerEvent) {
      element.addEventListener('pointerdown', down);
      element.addEventListener('pointerup', up);
      element.addEventListener('pointercancel', up);
      element.addEventListener('lostpointercapture', up);
    } else {
      element.addEventListener('touchstart', down, { passive: false });
      element.addEventListener('touchend', up);
      element.addEventListener('touchcancel', up);
      element.addEventListener('mousedown', down);
      element.addEventListener('mouseup', up);
      element.addEventListener('mouseleave', up);
    }
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  function dpad(keys, alias = null) {
    const pad = h('div.gamepad__dpad');
    pad.append(h('span.gamepad__hub', { 'aria-hidden': 'true' }));
    const spots = { Up: 'up', Left: 'left', Right: 'right', Down: 'down' };
    for (const key of keys) {
      const spot = spots[key];
      if (!spot) continue;
      const btn = h(`button.gamepad__btn.gamepad__btn--dir.gamepad__btn--${spot}`, { type: 'button' });
      btn.append(h('span.gamepad__arrow', { 'aria-hidden': 'true' }));
      bindButton(btn, alias ? alias[key] : key);
      pad.append(btn);
    }
    return pad;
  }

  function actions() {
    const box = h('div.gamepad__actions');
    for (const key of profile.actions) {
      const btn = h('button.gamepad__btn.gamepad__btn--action', { type: 'button' });
      btn.textContent = iconLabel(key);
      bindButton(btn, key);
      box.append(btn);
    }
    for (const key of profile.extras) {
      const btn = h('button.gamepad__btn.gamepad__btn--small', { type: 'button' });
      btn.textContent = iconLabel(key);
      bindButton(btn, key);
      box.append(btn);
    }
    return box;
  }

  function grid() {
    const box = h('div.gamepad__grid');
    for (const key of profile.grid) {
      const btn = h('button.gamepad__btn.gamepad__btn--key', { type: 'button' });
      btn.textContent = key;
      bindButton(btn, key);
      box.append(btn);
    }
    return box;
  }

  // lado esquerdo: movimento (dois D-pads quando o jogo é de 2 jogadores)
  const left = h('div.gamepad__side.gamepad__side--left');
  left.append(dpad(profile.move));
  node.append(left);

  if (profile.move2) {
    const right = h('div.gamepad__side.gamepad__side--right');
    right.append(dpad(profile.move2, { Up: 'W', Left: 'A', Down: 'S', Right: 'D' }));
    node.append(right);
  }

  const rightSide = h('div.gamepad__side.gamepad__side--right.gamepad__side--actions');
  if (profile.grid.length) rightSide.append(grid());
  if (profile.actions.length || profile.extras.length) rightSide.append(actions());
  node.append(rightSide);

  const hideBtn = h('button.gamepad__hide', { type: 'button', 'aria-label': 'Ocultar controles' }, '×');
  hideBtn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    hide();
    onChange?.(false);
  });
  node.append(hideBtn);

  function visible() {
    return !node.classList.contains('is-hidden');
  }

  function show() {
    node.classList.remove('is-hidden');
    writePref(game.id, 'on');
  }

  function hide() {
    releaseAll();
    node.classList.add('is-hidden');
    writePref(game.id, 'off');
  }

  function toggle() {
    if (visible()) hide();
    else show();
    return visible();
  }

  function onBlur() {
    releaseAll();
  }

  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onBlur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });

  host.append(node);

  const pref = gamePref(game.id);
  if (pref === 'off') node.classList.add('is-hidden');
  node.dataset.confidence = profile.confidence || 'documented';

  return {
    node,
    layout: profile.layout,
    visible,
    show,
    hide,
    toggle,
    destroy() {
      releaseAll();
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', onBlur);
      node.remove();
    },
  };
}

/** O jogo tem como receber teclas fora do teclado físico? */
export function canUseGamepad(host) {
  return canSendKeys(host, isNativeApp());
}

export const GAMEPAD_HINT = NO_DOM_PREFIX;

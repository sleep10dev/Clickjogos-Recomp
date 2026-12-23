/**
 * Ponte com o app Android (Capacitor).
 *
 * No APK os jogos rodam em iframes de outra origem, então eventos sintéticos do
 * navegador nunca chegam ao jogo. A única rota é o motor: o plugin `GameKeys`
 * entrega a tecla ao WebView (`dispatchKeyEvent`), exatamente como um teclado
 * físico faria — inclusive dentro do iframe que tem foco.
 *
 * Fora do Android tudo isso é nulo e a interface continua igual.
 */

import { Capacitor, registerPlugin } from '@capacitor/core';

const GameKeys = registerPlugin('GameKeys');

function safe(fn, fallback = null) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/**
 * Verdadeiro somente dentro do app Android/iOS.
 * `window.__cjForceNative` existe para testes automatizados dos controles em
 * navegador (sem ele não há como exercitar caminho nativo no CI).
 */
export function isNativeApp() {
  if (typeof window !== 'undefined' && window.__cjForceNative === true) return true;
  return safe(() => Capacitor.isNativePlatform(), false) === true;
}

/** Plugin nativo: ponte do Capacitor ou um dublê injetado nos testes. */
function keysPlugin() {
  if (typeof window === 'undefined') return GameKeys;
  return window.__cjGameKeys || window.Capacitor?.Plugins?.GameKeys || GameKeys;
}

/** Envia keydown/keyup para o WebView. Resolve `false` quando não há ponte. */
export async function sendKey(name, down) {
  if (!isNativeApp()) return false;
  try {
    await keysPlugin().key({ name, down });
    return true;
  } catch (error) {
    console.warn('[native] tecla não entregue', name, error?.message || error);
    return false;
  }
}

/** Mantém a tela ligada enquanto um jogo está aberto. */
export async function keepAwake(on) {
  if (!isNativeApp()) return false;
  try {
    await keysPlugin().awake({ on: Boolean(on) });
    return true;
  } catch {
    return false;
  }
}

/**
 * Botão "voltar" do Android: sai da tela cheia, fecha o menu ou volta uma rota
 * antes de deixar o sistema fechar o app.
 */
export function installBackHandler({ closeDrawer = null } = {}) {
  if (typeof window === 'undefined') return;
  window.__cjBack = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
      return true;
    }
    if (document.body.classList.contains('is-theater-mode')) {
      document.body.classList.remove('is-theater-mode');
      document.body.classList.remove('is-playing');
      document.querySelector('.game-stage.is-theater')?.classList.remove('is-theater');
      return true;
    }
    if (document.body.classList.contains('is-drawer-open') || document.querySelector('.drawer.is-open')) {
      safe(() => closeDrawer?.());
      return true;
    }
    const hash = window.location.hash || '#/';
    if (hash !== '#/' && hash !== '') {
      window.history.back();
      return true;
    }
    return false;
  };
}

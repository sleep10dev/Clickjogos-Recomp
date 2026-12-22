/**
 * Router por hash.
 *
 * Hash routing mantém a aplicação funcionando em `file://` (Electron), em
 * WebView (Android) e em qualquer hospedagem estática sem regras de rewrite.
 */

const listeners = new Set();

let current = { path: '/', query: new URLSearchParams(), hash: '#/' };
let started = false;
const scrollPositions = new Map();

function parse() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [rawPath, rawQuery = ''] = raw.split('?');
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  return {
    path: path.replace(/\/{2,}/g, '/') || '/',
    query: new URLSearchParams(rawQuery),
  };
}

function emit(reason) {
  current = { ...parse(), reason };
  for (const listener of listeners) {
    try {
      listener(current);
    } catch (error) {
      console.error('[router] handler falhou', error);
    }
  }
}

export const router = {
  start() {
    if (started) return;
    started = true;
    window.addEventListener('hashchange', () => {
      const next = parse();
      if (next.path === current.path && next.query.toString() === current.query.toString()) return;
      scrollPositions.set(current.path + current.query.toString(), window.scrollY);
      emit('navigate');
    });
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/');
    }
    emit('init');
  },

  navigate(path, { replace = false } = {}) {
    const target = path.startsWith('#') ? path : `#${path.startsWith('/') ? '' : '/'}${path}`;
    if (replace) {
      window.history.replaceState(null, '', target);
      emit('replace');
    } else if (window.location.hash === target) {
      emit('same');
    } else {
      window.location.hash = target;
    }
  },

  current() {
    return current;
  },

  onChange(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  },

  /** Restaura a posição de rolagem de uma rota já visitada. */
  restoreScroll() {
    const key = current.path + current.query.toString();
    const y = scrollPositions.get(key);
    if (typeof y === 'number') {
      window.scrollTo({ top: y, behavior: 'instant' in window ? 'instant' : 'auto' });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  },

  top() {
    window.scrollTo({ top: 0, behavior: 'auto' });
  },
};

/** Converte valores em parâmetros de rota seguros. */
export function routeParam(value) {
  return encodeURIComponent(String(value));
}

export default router;

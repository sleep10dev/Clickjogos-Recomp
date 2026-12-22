/**
 * Armazenamento local com namespace, versionamento e degradação segura.
 *
 * Usa localStorage quando disponível e cai para memória quando o navegador
 * bloqueia o acesso (modo privado, políticas de armazenamento, WebView restrito).
 * Nunca lança exceção para o chamador: uma falha de escrita é reportada no
 * retorno para que a interface possa avisar o usuário.
 */

const NAMESPACE = 'cjr';
const VERSION = 1;

function keyOf(name) {
  return `${NAMESPACE}:v${VERSION}:${name}`;
}

function createMemoryBackend() {
  const map = new Map();
  return {
    persistent: false,
    get: (key) => (map.has(key) ? map.get(key) : null),
    set: (key, value) => {
      map.set(key, value);
      return true;
    },
    remove: (key) => {
      map.delete(key);
      return true;
    },
    keys: () => [...map.keys()],
  };
}

function createLocalBackend() {
  try {
    const probe = `${NAMESPACE}:probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
  } catch {
    return createMemoryBackend();
  }
  return {
    persistent: true,
    get: (key) => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set: (key, value) => {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    remove: (key) => {
      try {
        window.localStorage.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
    keys: () => {
      try {
        return Object.keys(window.localStorage).filter((key) => key.startsWith(`${NAMESPACE}:`));
      } catch {
        return [];
      }
    },
  };
}

const backend = typeof window === 'undefined' ? createMemoryBackend() : createLocalBackend();

export const storage = {
  get persistent() {
    return backend.persistent;
  },

  read(name, fallback) {
    const raw = backend.get(keyOf(name));
    if (raw === null || raw === undefined) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  },

  write(name, value) {
    const ok = backend.set(keyOf(name), JSON.stringify(value));
    if (!ok) storage.lastError = 'quota';
    return ok;
  },

  remove(name) {
    return backend.remove(keyOf(name));
  },

  clearAll() {
    for (const key of backend.keys()) backend.remove(key);
  },

  lastError: null,
};

export default storage;

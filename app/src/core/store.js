/**
 * Estado da aplicação: favoritos, recentes e preferências.
 * Persistência delegada ao módulo de armazenamento; a interface só assina eventos.
 */

import storage from './storage.js';

const listeners = new Map();

function emit(topic) {
  for (const callback of listeners.get(topic) || []) {
    try {
      callback();
    } catch (error) {
      console.error('[store] listener falhou', error);
    }
  }
}

export function subscribe(topic, callback) {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic).add(callback);
  return () => listeners.get(topic)?.delete(callback);
}

const DEFAULT_SETTINGS = {
  showPlatformBadges: true,
  heroAutoplay: true,
  showRecentRow: true,
  compactGrid: false,
  onScreenControls: true,
  keepAwake: true,
};

const state = {
  favorites: storage.read('favorites', []),
  recent: storage.read('recent', []),
  settings: { ...DEFAULT_SETTINGS, ...storage.read('settings', {}) },
};

const MAX_RECENT = 60;

if (!Array.isArray(state.favorites)) state.favorites = [];
if (!Array.isArray(state.recent)) state.recent = [];

export const library = {
  favorites() {
    return [...state.favorites];
  },

  favoriteIds() {
    return new Set(state.favorites.map((item) => item.id));
  },

  isFavorite(id) {
    return state.favorites.some((item) => item.id === id);
  },

  toggleFavorite(id, title = null) {
    const exists = state.favorites.some((item) => item.id === id);
    if (exists) {
      state.favorites = state.favorites.filter((item) => item.id !== id);
    } else {
      state.favorites = [{ id, title, addedAt: new Date().toISOString() }, ...state.favorites];
    }
    storage.write('favorites', state.favorites);
    emit('favorites');
    return !exists;
  },

  removeFavorite(id) {
    state.favorites = state.favorites.filter((item) => item.id !== id);
    storage.write('favorites', state.favorites);
    emit('favorites');
  },

  clearFavorites() {
    state.favorites = [];
    storage.write('favorites', state.favorites);
    emit('favorites');
  },

  recent() {
    return [...state.recent];
  },

  recordPlay(id, title = null) {
    state.recent = [
      { id, title, playedAt: new Date().toISOString() },
      ...state.recent.filter((item) => item.id !== id),
    ].slice(0, MAX_RECENT);
    storage.write('recent', state.recent);
    emit('recent');
  },

  clearRecent() {
    state.recent = [];
    storage.write('recent', state.recent);
    emit('recent');
  },
};

export const settings = {
  all() {
    return { ...state.settings };
  },

  get(key) {
    return state.settings[key];
  },

  set(key, value) {
    state.settings = { ...state.settings, [key]: value };
    storage.write('settings', state.settings);
    emit('settings');
  },
};

export const persistence = {
  available: storage.persistent,
  lastError: () => storage.lastError,
};

export default { library, settings, subscribe };

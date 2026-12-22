import test from 'node:test';
import assert from 'node:assert/strict';

// Stub mínimo de localStorage para exercitar o módulo fora do navegador.
class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  get length() {
    return this.map.size;
  }
  key(index) {
    return [...this.map.keys()][index] ?? null;
  }
}

const store = new MemoryStorage();
globalThis.window = { localStorage: store };
Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true });

const { library, settings } = await import('../../app/src/core/store.js');

test('favoritar e desfavoritar alterna e persiste', () => {
  assert.equal(library.isFavorite('jogos-3d/3d-fusion'), false);
  const added = library.toggleFavorite('jogos-3d/3d-fusion', '3D Fusion');
  assert.equal(added, true);
  assert.equal(library.isFavorite('jogos-3d/3d-fusion'), true);
  assert.match(store.getItem('cjr:v1:favorites'), /3d-fusion/);

  const removed = library.toggleFavorite('jogos-3d/3d-fusion');
  assert.equal(removed, false);
  assert.equal(library.favorites().length, 0);
});

test('favoritos mantêm o mais recente primeiro', () => {
  library.clearFavorites();
  library.toggleFavorite('a/b', 'B');
  library.toggleFavorite('c/d', 'D');
  assert.deepEqual(
    library.favorites().map((item) => item.id),
    ['c/d', 'a/b'],
  );
});

test('recentes não duplicam e ficam no topo', () => {
  library.clearRecent();
  library.recordPlay('a/b', 'B');
  library.recordPlay('c/d', 'D');
  library.recordPlay('a/b', 'B');
  assert.deepEqual(
    library.recent().map((item) => item.id),
    ['a/b', 'c/d'],
  );
});

test('recentes respeitam o limite de 60 entradas', () => {
  library.clearRecent();
  for (let i = 0; i < 75; i += 1) library.recordPlay(`cat/game-${i}`, `Game ${i}`);
  assert.equal(library.recent().length, 60);
  assert.equal(library.recent()[0].id, 'cat/game-74');
});

test('preferências são gravadas e lidas', () => {
  settings.set('heroAutoplay', false);
  assert.equal(settings.get('heroAutoplay'), false);
  assert.match(store.getItem('cjr:v1:settings'), /heroAutoplay/);
});

test('armazenamento corrompido não derruba a aplicação', async () => {
  store.setItem('cjr:v1:favorites', '{invalido');
  const { storage } = await import('../../app/src/core/storage.js');
  assert.deepEqual(storage.read('favorites', []), []);
});

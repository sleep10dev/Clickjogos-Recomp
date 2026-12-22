import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSource, PLATFORM_LABELS } from '../../app/src/core/sources.js';

const remoteGame = {
  id: 'jogos-3d/3d-fusion',
  title: '3D Fusion',
  source: { platform: 'playgama', host: 'playgama.com', format: 'html5', embedUrl: 'https://playgama.com/export/game/1' },
  local: null,
};

test('jogo sem pacote local aponta para o iframe original', () => {
  const source = resolveSource(remoteGame, { online: true });
  assert.equal(source.mode, 'remote');
  assert.equal(source.url, 'https://playgama.com/export/game/1');
  assert.equal(source.offlineStatus, 'online-only');
  assert.equal(source.requiresNetwork, true);
  assert.equal(source.platformLabel, PLATFORM_LABELS.playgama);
});

test('jogo remoto offline é marcado como indisponível, sem prometer offline', () => {
  const source = resolveSource(remoteGame, { online: false });
  assert.equal(source.mode, 'remote');
  assert.equal(source.offlineStatus, 'needs-download');
  assert.match(source.note, /não abre sem internet/i);
});

test('pacote local tem prioridade e dispensa rede', () => {
  const source = resolveSource(
    { ...remoteGame, local: { path: 'jogos-3d/3d-fusion/index.html', format: 'html5' } },
    { online: false },
  );
  assert.equal(source.mode, 'local');
  assert.equal(source.offlineStatus, 'available');
  assert.equal(source.requiresNetwork, false);
  assert.match(source.url, /games\/jogos-3d\/3d-fusion\/index\.html$/);
});

test('pacote Flash local usa o mesmo fluxo e informa o Ruffle', () => {
  const source = resolveSource({ ...remoteGame, local: { path: 'jogos-classicos/pinball.swf', format: 'flash' } }, { online: false });
  assert.equal(source.mode, 'local');
  assert.equal(source.format, 'flash');
  assert.match(source.note, /Ruffle/);
});

test('ficha sem endereço de execução não finge funcionar', () => {
  const source = resolveSource({ id: 'x/y', title: 'Y', source: null, local: null }, { online: true });
  assert.equal(source.mode, 'none');
  assert.equal(source.offlineStatus, 'unavailable');
  assert.equal(source.url, null);
});

test('plataforma desconhecida cai em rótulo genérico', () => {
  const source = resolveSource({ id: 'x/y', source: { platform: 'narnia', embedUrl: 'https://example.com/a' } }, { online: true });
  assert.equal(source.platformLabel, PLATFORM_LABELS.external);
});

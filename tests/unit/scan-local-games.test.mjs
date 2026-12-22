import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tmp = mkdtempSync(path.join(os.tmpdir(), 'cjr-scan-'));
const out = path.join(tmp, 'local-games.json');

execFileSync(process.execPath, [
  path.join(ROOT, 'tools', 'scan-local-games.mjs'),
  `--dir=${path.join(ROOT, 'tests', 'fixtures', 'games')}`,
  `--out=${out}`,
]);

const result = JSON.parse(readFileSync(out, 'utf8'));

test('scanner identifica pacotes pela convenção categoria/slug', () => {
  assert.equal(result.count, 2);
  assert.ok(result.games['jogos-classicos/pong-fixture']);
  assert.ok(result.games['jogos-classicos/flash-fixture']);
});

test('scanner reconhece pacote Flash pelo .swf', () => {
  const flash = result.games['jogos-classicos/flash-fixture'];
  assert.equal(flash.format, 'flash');
  assert.equal(flash.entry, 'jogo.swf');
  assert.equal(flash.path, 'jogos-classicos/flash-fixture/jogo.swf');
});

test('scanner detecta entrada HTML e formato', () => {
  const game = result.games['jogos-classicos/pong-fixture'];
  assert.equal(game.entry, 'index.html');
  assert.equal(game.format, 'html5');
  assert.equal(game.category, 'jogos-classicos');
  assert.ok(game.files >= 2, 'index.html + game.json');
});

test('metadados do game.json são preservados', () => {
  const game = result.games['jogos-classicos/pong-fixture'];
  assert.equal(game.title, 'Pong de Teste');
  assert.match(game.license, /livre/i);
});

test('caminho do pacote é relativo e seguro', () => {
  const game = result.games['jogos-classicos/pong-fixture'];
  assert.equal(game.path, 'jogos-classicos/pong-fixture/index.html');
  assert.equal(game.path.includes('..'), false);
});

test('sem avisos de convenção', () => {
  assert.deepEqual(result.warnings, []);
});

test.after(() => rmSync(tmp, { recursive: true, force: true }));

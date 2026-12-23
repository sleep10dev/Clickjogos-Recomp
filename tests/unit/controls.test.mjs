import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyGame, keysFromText, mentionsPointer, buildProfile, resolveControls, KEY_DEFS } from '../../app/src/core/controls.js';

const game = (extra = {}) => ({
  id: 'jogos-de-acao/exemplo',
  title: 'Exemplo',
  category: { slug: 'jogos-de-puzzle' },
  ...extra,
});

test('ficha que cita setas vira perfil documentado', () => {
  const result = classifyGame(game({ description: 'Use as setas do teclado para se movimentar e pular os obstáculos.' }));
  assert.equal(result.confidence, 'documented');
  assert.deepEqual(result.keys.sort(), ['Down', 'Left', 'Right', 'Up'].sort());
});

test('WASD e barra de espaço são reconhecidos juntos', () => {
  const keys = keysFromText('Mova-se com W, A, S e D e atire com a barra de espaço.');
  assert.ok(keys.includes('W') && keys.includes('A') && keys.includes('S') && keys.includes('D'));
  assert.ok(keys.includes('Space'));
});

test('menção genérica a teclado cai no esquema mais comum', () => {
  const keys = keysFromText('Use o teclado para controlar o personagem.');
  assert.deepEqual(keys.sort(), ['Down', 'Left', 'Right', 'Space', 'Up'].sort());
});

test('ficha que descreve mouse não ganha teclado', () => {
  const result = classifyGame(game({ description: 'Clique e arraste as peças para montar o quebra-cabeça.' }));
  assert.equal(result, null);
  assert.equal(mentionsPointer('arraste as peças'), true);
});

test('gênero de movimento gera sugestão, não documentação', () => {
  const result = classifyGame(game({ category: { slug: 'jogos-de-corrida' } }));
  assert.equal(result.confidence, 'suggested');
  assert.ok(result.keys.includes('Left') && result.keys.includes('Space'));
});

test('puzzle sem pistas fica sem controles', () => {
  assert.equal(classifyGame(game({ description: 'Resolva o desafio.' })), null);
});

test('buildProfile escolhe o layout pelo conjunto de teclas', () => {
  assert.equal(buildProfile(['Left', 'Right', 'Space']).layout, 'L1');
  assert.equal(buildProfile(['Left', 'Right', 'Space', 'Shift']).layout, 'L2');
  assert.equal(buildProfile(['Left', 'Right', 'Space', 'Shift', 'Ctrl']).layout, 'L3');
  assert.equal(buildProfile(['Left', 'Right', 'W', 'A', 'S', 'D']).layout, 'L4');
  assert.equal(buildProfile(['Enter', 'Escape']).layout, 'L5');
  assert.equal(buildProfile(['Left', 'Right', 'Space', '1', '2']).layout, 'L6');
});

test('perfil de dois jogadores separa setas e WASD', () => {
  const profile = buildProfile(['Left', 'Right', 'Up', 'Down', 'W', 'A', 'S', 'D', 'Space']);
  assert.equal(profile.layout, 'L4');
  assert.deepEqual(profile.move, ['Left', 'Right', 'Up', 'Down']);
  assert.deepEqual(profile.move2, ['W', 'A', 'S', 'D']);
});

test('resolveControls lê o mapa gerado e devolve o perfil pronto', () => {
  const map = { 'jogos-de-acao/exemplo': { keys: ['Left', 'Right', 'Space'], confidence: 'documented' } };
  const profile = resolveControls(game(), map);
  assert.equal(profile.layout, 'L1');
  assert.equal(profile.confidence, 'documented');
  assert.deepEqual(profile.actions, ['Space']);
  assert.equal(resolveControls(game({ id: 'nao/existe' }), map), null);
});

test('toda tecla do perfil tem evento e código Android', () => {
  for (const [name, def] of Object.entries(KEY_DEFS)) {
    assert.ok(def.key, `${name} sem key`);
    assert.ok(def.code, `${name} sem code`);
    assert.ok(def.keyCode > 0, `${name} sem keyCode`);
    assert.match(def.android, /^[A-Z0-9_]+$/, `${name} com código Android inválido`);
  }
});

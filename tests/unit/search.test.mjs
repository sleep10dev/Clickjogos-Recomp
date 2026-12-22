import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, tokenize, searchGames, buildSnippet } from '../../app/src/core/search.js';

const games = [
  { id: 'jogos-de-corrida/moto-race', title: 'Moto Race' },
  { id: 'jogos-de-corrida/moto-race-2', title: 'Moto Race 2' },
  { id: 'jogos-de-acao/fuga-da-prisao', title: 'Fuga da Prisão' },
  { id: 'jogos-arcade/acao-total', title: 'Ação Total' },
  { id: 'jogos-de-puzzle/cubo-magico', title: 'Cubo Mágico 3D' },
];

test('normalize remove acentos, pontuação e caixa', () => {
  assert.equal(normalize('Ação & Coração: 2D!'), 'acao coracao 2d');
  assert.equal(normalize('   '), '');
});

test('tokenize separa termos', () => {
  assert.deepEqual(tokenize('Moto  RACE'), ['moto', 'race']);
});

test('busca ignora acentos nos dois sentidos', () => {
  const byAccent = searchGames(games, 'prisão');
  assert.equal(byAccent[0].game.id, 'jogos-de-acao/fuga-da-prisao');
  const byPlain = searchGames(games, 'prisao');
  assert.equal(byPlain[0].game.id, 'jogos-de-acao/fuga-da-prisao');
  const noAccentTitle = searchGames(games, 'magico');
  assert.equal(noAccentTitle[0].game.id, 'jogos-de-puzzle/cubo-magico');
});

test('título exato vence título parcial', () => {
  const results = searchGames(games, 'moto race');
  assert.equal(results[0].game.id, 'jogos-de-corrida/moto-race');
  assert.equal(results[1].game.id, 'jogos-de-corrida/moto-race-2');
});

test('todos os termos precisam aparecer', () => {
  assert.equal(searchGames(games, 'moto fuga').length, 0);
  assert.ok(searchGames(games, 'moto race').length >= 2);
});

test('descrição entra na busca quando o texto é fornecido', () => {
  const texts = new Map([['jogos-de-puzzle/cubo-magico', 'cubo magico quebra cabeca colorido']]);
  const results = searchGames(games, 'quebra cabeca', { texts });
  assert.equal(results.length, 1);
  assert.equal(results[0].game.id, 'jogos-de-puzzle/cubo-magico');
});

test('consulta vazia devolve lista vazia', () => {
  assert.deepEqual(searchGames(games, '   '), []);
});

test('snippet recorta em volta do termo', () => {
  const text = 'a'.repeat(200) + ' corrida ' + 'b'.repeat(200);
  const snippet = buildSnippet(text, ['corrida'], 60);
  assert.ok(snippet.length < 80);
  assert.ok(snippet.includes('corrida'));
});

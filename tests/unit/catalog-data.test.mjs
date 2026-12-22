import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = path.join(ROOT, 'app', 'public', 'data');

const readJson = async (name) => JSON.parse(await readFile(path.join(DATA, name), 'utf8'));

const catalog = await readJson('catalog.json');
const index = await readJson('catalog.index.json');
const categories = await readJson('categories.json');
const home = await readJson('home.json');
const assets = await readJson('assets.json');

test('catálogo cobre o espelho inteiro', () => {
  assert.ok(catalog.games.length >= 7000, `esperado 7000+, obtido ${catalog.games.length}`);
  assert.equal(catalog.totals.games, catalog.games.length);
  assert.equal(index.games.length, catalog.games.length);
});

test('identificadores são únicos e estáveis', () => {
  const ids = new Set();
  for (const game of catalog.games) {
    assert.ok(game.id && game.id.includes('/'), `id inválido: ${game.id}`);
    assert.equal(ids.has(game.id), false, `id duplicado: ${game.id}`);
    ids.add(game.id);
  }
});

test('todo jogo tem título e categoria nomeada', () => {
  const semTitulo = catalog.games.filter((game) => !game.title);
  assert.equal(semTitulo.length, 0);
  const semCategoria = catalog.games.filter((game) => !game.category?.name);
  assert.equal(semCategoria.length, 0, `${semCategoria.length} jogos sem nome de categoria`);
});

test('nada de dados inventados: descrições ausentes são nulas', () => {
  const vazias = catalog.games.filter((game) => game.description !== null && game.description.trim() === '');
  assert.equal(vazias.length, 0);
  assert.equal(catalog.totals.withoutDescription, catalog.games.filter((game) => !game.description).length);
});

test('toda ficha registra a fonte de execução', () => {
  for (const game of catalog.games) {
    assert.ok(game.source, `sem fonte: ${game.id}`);
    assert.ok(game.source.platform, `sem plataforma: ${game.id}`);
    assert.ok(game.source.embedUrl, `sem endereço: ${game.id}`);
  }
});

test('capas marcadas como disponíveis existem no espelho', async () => {
  const amostra = assets.thumbnails.slice(0, 200);
  for (const rel of amostra) {
    const info = await stat(path.join(ROOT, rel.replace(/^\//, '')));
    assert.ok(info.size > 0, `arquivo vazio: ${rel}`);
  }
  assert.ok(assets.thumbnails.length > 7000, `capas indexadas: ${assets.thumbnails.length}`);
});

test('contagem por categoria bate com o índice', () => {
  const soma = categories.categories.reduce((total, category) => total + category.gamesCount, 0);
  assert.equal(soma, catalog.games.length);
});

test('home referencia apenas jogos que existem no catálogo', () => {
  const ids = new Set(catalog.games.map((game) => game.id));
  const faltando = [];
  for (const section of home.sections) {
    for (const id of section.games) {
      if (!ids.has(id)) faltando.push(id);
    }
  }
  assert.equal(faltando.length, 0, `referências órfãs: ${faltando.slice(0, 5).join(', ')}`);
});

test('imagens da home e ícones de categoria existem', async () => {
  const imagens = [
    ...home.stories.map((item) => item.image),
    ...home.banners.map((item) => item.image),
    ...categories.categories.map((item) => item.icon),
  ].filter(Boolean);
  const amostra = imagens.slice(0, 60);
  for (const rel of amostra) {
    const info = await stat(path.join(ROOT, rel.replace(/^\//, ''))).catch(() => null);
    assert.ok(info && info.size > 0, `imagem ausente: ${rel}`);
  }
});

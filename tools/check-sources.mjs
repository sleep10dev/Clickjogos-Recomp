#!/usr/bin/env node
/**
 * Diagnóstico das fontes de execução.
 *
 * O catálogo inteiro depende de iframes de portais. Este script consulta uma
 * amostra de cada portal e classifica o que ainda responde e se permite
 * incorporação (X-Frame-Options / CSP frame-ancestors).
 *
 * Uso:
 *   node tools/check-sources.mjs            # amostra padrão (40 por portal)
 *   node tools/check-sources.mjs --all      # todas as fichas (demorado)
 *   node tools/check-sources.mjs --sample=10
 *
 * Saída: relatório em docs/RELATORIO-FONTES.md e JSON em app/public/data/sources-report.json
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const sampleSize = Number((args.find((arg) => arg.startsWith('--sample=')) || '--sample=40').split('=')[1]);
const all = args.includes('--all');
const CONCURRENCY = Number((args.find((arg) => arg.startsWith('--concurrency=')) || '--concurrency=4').split('=')[1]);
const TIMEOUT_MS = 15000;
const resume = args.includes('--resume');
const PROGRESS_PATH = path.join(ROOT, 'tools/.sources-progress.json');

const catalog = JSON.parse(await fs.readFile(path.join(ROOT, 'app/public/data/catalog.json'), 'utf8'));

const byPlatform = new Map();
for (const game of catalog.games) {
  const platform = game.source?.platform || 'unknown';
  if (!byPlatform.has(platform)) byPlatform.set(platform, []);
  byPlatform.get(platform).push(game);
}

/** Distribui a amostra de forma uniforme dentro da lista. */
function pick(list, count) {
  if (all || list.length <= count) return list;
  const step = list.length / count;
  return Array.from({ length: count }, (_, index) => list[Math.floor(index * step)]);
}

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'ClickJogosReborn/0.1 (verificação de disponibilidade)' },
    });
    const xfo = (response.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (response.headers.get('content-security-policy') || '').toLowerCase();
    const ancestors = /frame-ancestors([^;]*)/.exec(csp)?.[1]?.trim() || null;

    let framing = 'allowed';
    if (xfo.includes('deny') || xfo.includes('sameorigin')) framing = 'blocked';
    if (ancestors && !ancestors.includes('*')) framing = 'blocked';

    // Consome só o começo do corpo para não baixar jogos inteiros.
    await response.body?.cancel().catch(() => {});

    return {
      status: response.status,
      framing,
      xfo: xfo || null,
      frameAncestors: ancestors,
      state: response.status >= 200 && response.status < 300 ? (framing === 'allowed' ? 'ok' : 'blocked') : response.status === 404 ? 'gone' : 'error',
    };
  } catch (error) {
    const message = String(error.message || error);
    // Alguns portais devolvem cabeçalhos gigantes (CSP imenso) que estouram o
    // parser do Node. Nesse caso, refazemos com curl para ler os cabeçalhos.
    if (/header overflow|HPE_HEADER_OVERFLOW/i.test(message) || /fetch failed/i.test(message)) {
      const viaCurl = await probeWithCurl(url);
      if (viaCurl) return viaCurl;
    }
    return { status: null, framing: 'unknown', state: 'unreachable', error: message };
  } finally {
    clearTimeout(timer);
  }
}

/** Alternativa via curl, tolerante a cabeçalhos enormes. */
async function probeWithCurl(url) {
  try {
    const { stdout } = await execFileAsync(
      'curl',
      ['-s', '-o', 'NUL', '-D', '-', '-L', '--max-time', '15', '-A', 'ClickJogosReborn/0.1', url],
      { maxBuffer: 8 * 1024 * 1024, timeout: 20000, windowsHide: true },
    );
    const blocks = stdout.split(/\r?\n\r?\n/).filter((block) => /^HTTP\//.test(block));
    if (!blocks.length) return null;
    const last = blocks[blocks.length - 1];
    const status = Number(/^HTTP\/[\d.]+\s+(\d{3})/.exec(last)?.[1] || 0);
    const xfo = ((/x-frame-options:\s*([^\r\n]+)/i.exec(last) || [])[1] || '').toLowerCase();
    const ancestors = ((/frame-ancestors([^;\r\n]*)/i.exec(last) || [])[1] || '').trim() || null;
    let framing = 'allowed';
    if (xfo.includes('deny') || xfo.includes('sameorigin')) framing = 'blocked';
    if (ancestors && !ancestors.includes('*')) framing = 'blocked';
    return {
      status,
      framing,
      xfo: xfo || null,
      frameAncestors: ancestors,
      state: status >= 200 && status < 300 ? (framing === 'allowed' ? 'ok' : 'blocked') : status === 404 ? 'gone' : 'error',
      via: 'curl',
    };
  } catch {
    return null;
  }
}

async function mapLimit(items, limit, fn) {
  const results = [];
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await fn(items[current], current);
    }
  });
  await Promise.all(workers);
  return results;
}

const report = { generatedAt: new Date().toISOString(), samplePerPlatform: all ? 'all' : sampleSize, platforms: {}, games: {} };

// Um portal pode levar horas (o Yandex devolve 404 ou trava até o timeout em 5.769
// fichas). O progresso fica fora do app, em tools/, para permitir retomar depois.
let checked = new Set();
if (resume) {
  try {
    const saved = JSON.parse(await fs.readFile(PROGRESS_PATH, 'utf8'));
    checked = new Set(saved.checked || []);
    const previous = JSON.parse(await fs.readFile(path.join(ROOT, 'app/public/data/sources-report.json'), 'utf8'));
    Object.assign(report.games, previous.games || {});
    console.log(`› retomando: ${checked.size} fichas já verificadas`);
  } catch {
    /* primeira execução */
  }
}

const saveProgress = async () => {
  await fs.writeFile(PROGRESS_PATH, JSON.stringify({ savedAt: new Date().toISOString(), checked: [...checked] }));
};
const saveReport = async () => {
  // Minificado: com 6.424 fichas com falha a indentação dobrava o arquivo.
  await fs.writeFile(
    path.join(ROOT, 'app/public/data/sources-report.json'),
    JSON.stringify({ ...report, generatedAt: new Date().toISOString() }),
  );
};

for (const [platform, games] of [...byPlatform.entries()].sort((a, b) => b[1].length - a[1].length)) {
  const sample = pick(games, sampleSize);
  console.log(`› ${platform}: ${sample.length} de ${games.length}`);
  const results = await mapLimit(sample, CONCURRENCY, async (game) => {
    const probeResult = await probe(game.source.embedUrl);
    // Só as falhas entram no mapa por jogo: é o que a ficha precisa mostrar.
    if (probeResult.state !== 'ok') {
      report.games[game.id] = { state: probeResult.state, status: probeResult.status ?? null };
    }
    return { id: game.id, title: game.title, url: game.source.embedUrl, ...probeResult };
  });

  const summary = results.reduce((acc, item) => {
    acc[item.state] = (acc[item.state] || 0) + 1;
    return acc;
  }, {});

  report.platforms[platform] = {
    total: games.length,
    sampled: sample.length,
    summary,
    failures: results.filter((item) => item.state !== 'ok').slice(0, 8),
  };
  console.log(`  ${JSON.stringify(summary)}`);
}

await saveProgress();
await saveReport();

const lines = [
  '# Relatório das fontes de execução',
  '',
  `Gerado em ${new Date(report.generatedAt).toLocaleString('pt-BR')} por \`tools/check-sources.mjs\`.`,
  '',
  'Cada ficha do catálogo aponta para o iframe do portal original. Este relatório mede o que',
  'ainda responde e o que permite incorporação em outro domínio (`X-Frame-Options`/`frame-ancestors`).',
  'É um retrato do momento: portais mudam sem aviso.',
  '',
  'O mesmo dado alimenta a ficha do jogo: `app/public/data/sources-report.json` guarda um mapa',
  '`games[id] = { state, status }` só com as fichas que falharam, e a ficha mostra o aviso',
  '“A fonte original não respondeu na última verificação” junto da linha “Última verificação da fonte”.',
  '',
  '| Portal | Jogos no catálogo | Amostra | Respondem e permitem iframe | Bloqueiam iframe | Sumiram (404) | Falha/rede |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
];
for (const [platform, data] of Object.entries(report.platforms)) {
  const s = data.summary;
  lines.push(
    `| ${platform} | ${data.total} | ${data.sampled} | ${s.ok || 0} | ${s.blocked || 0} | ${s.gone || 0} | ${(s.error || 0) + (s.unreachable || 0)} |`,
  );
}
lines.push('', '## Detalhes por portal', '');
for (const [platform, data] of Object.entries(report.platforms)) {
  lines.push(`### ${platform}`, '');
  if (data.failures.length) {
    lines.push('| Jogo | Estado | HTTP | Motivo |', '| --- | --- | ---: | --- |');
    for (const failure of data.failures) {
      const reason = failure.xfo ? `X-Frame-Options: ${failure.xfo}` : failure.frameAncestors ? `frame-ancestors: ${failure.frameAncestors}` : failure.error || '—';
      lines.push(`| ${failure.title} | ${failure.state} | ${failure.status ?? '—'} | ${reason} |`);
    }
  } else {
    lines.push('Nenhuma falha na amostra.');
  }
  lines.push('');
}
await fs.writeFile(path.join(ROOT, 'docs/RELATORIO-FONTES.md'), lines.join('\n'));

console.log('\n› Relatório escrito em docs/RELATORIO-FONTES.md');

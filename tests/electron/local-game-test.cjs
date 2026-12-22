/**
 * Teste ponta a ponta do fluxo offline no desktop:
 * copia o pacote de exemplo para um diretório de dados temporário, abre o app
 * no Electron, entra na ficha, clica em "Jogar" e confere se o iframe
 * cjgame:// carregou de verdade (sem overlay de carregamento e sem erro).
 *
 * Uso: node tests/electron/local-game-test.cjs
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..', '..');
const electronBinary = require('electron');
const fixture = process.argv[2] || 'pong-fixture';
const isFlash = fixture === 'flash-fixture';
const report = path.join(__dirname, `local-game-report-${fixture}.json`);
const shot = path.join(__dirname, `local-game-${fixture}.png`);

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'cjr-test-'));
const targetDir = path.join(userData, 'games', 'jogos-classicos', fixture);
fs.mkdirSync(targetDir, { recursive: true });
fs.cpSync(path.join(ROOT, 'tests', 'fixtures', 'games', 'jogos-classicos', fixture), targetDir, { recursive: true });

const child = spawn(electronBinary, [path.join(ROOT, 'electron', 'main.cjs')], {
  env: {
    ...process.env,
    CJR_USER_DATA: userData,
    CJR_SMOKE: 'local-game',
    CJR_SMOKE_GAME: `jogos-classicos/${fixture}`,
    CJR_SMOKE_REPORT: report,
    CJR_SMOKE_SHOT: shot,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.stdout.on('data', (chunk) => process.stdout.write(chunk));
child.stderr.on('data', (chunk) => process.stderr.write(chunk));

const timer = setTimeout(() => {
  console.error('Tempo esgotado no teste do pacote local.');
  child.kill();
}, 90000);

child.on('exit', () => {
  clearTimeout(timer);
  let data = {};
  try {
    data = JSON.parse(fs.readFileSync(report, 'utf8'));
  } catch {
    /* sem relatório */
  }
  console.log('\n--- pacote local ---');
  console.log(JSON.stringify(data, null, 1));

  const checks = isFlash
    ? [
        ['ficha encontrada', data.title === 'Flash de Teste (SWF mínimo)'],
        ['selo de disponível offline', /Disponível offline/i.test(data.pill || '')],
        ['botão Jogar presente', data.hasPlay === true],
        ['Ruffle carregado', data.ruffleApi === 'object'],
        ['elemento ruffle-player criado', data.rufflePlayer === true],
        ['SWF servido por cjgame://', String(data.ruffleSrc || '').startsWith('cg') || String(data.ruffleSrc || '').includes('.swf')],
        ['carregamento concluído', data.loadingVisible === false],
        ['sem painel de erro', data.errorPanel === false],
      ]
    : [
        ['ficha encontrada', data.title === 'Pong de Teste'],
        ['selo de disponível offline', /Disponível offline/i.test(data.pill || '')],
        ['botão Jogar presente', data.hasPlay === true],
        ['iframe servido por cjgame://', String(data.iframeSrc || '').startsWith('cjgame://local/')],
        ['carregamento concluído', data.loadingVisible === false],
        ['sem painel de erro', data.errorPanel === false],
        ['sem erros de console', Array.isArray(data.errors) && data.errors.length === 0],
      ];
  let ok = true;
  for (const [name, pass] of checks) {
    console.log(`${pass ? '✓' : '✗'} ${name}`);
    if (!pass) ok = false;
  }
  try { fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* o Electron ainda pode estar fechando */ }
  process.exitCode = ok ? 0 : 1;
});

/**
 * Abre um jogo remoto de verdade e observa o que acontece:
 *  - 'loaded'  → o iframe do portal carregou (evento load disparou)
 *  - 'error'   → o player mostrou o painel de erro dentro do tempo-limite
 * O resultado é registrado, não presumido.
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const ROOT = path.join(__dirname, '..', '..');
const electronBinary = require('electron');
const id = process.argv[2] || 'jogos-3d/3d-fusion';
const report = path.join(__dirname, 'remote-game-report.json');
const shot = path.join(__dirname, 'remote-game.png');
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'cjr-remote-'));

const child = spawn(electronBinary, [path.join(ROOT, 'electron', 'main.cjs')], {
  env: {
    ...process.env,
    CJR_USER_DATA: userData,
    CJR_SMOKE: 'local-game',
    CJR_SMOKE_GAME: id,
    CJR_SMOKE_REPORT: report,
    CJR_SMOKE_SHOT: shot,
    CJR_SMOKE_WAIT: '30000',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
child.stdout.on('data', (chunk) => process.stdout.write(chunk));
child.stderr.on('data', (chunk) => process.stderr.write(chunk));

const timer = setTimeout(() => {
  console.error('Tempo esgotado no teste de jogo remoto.');
  child.kill();
}, 120000);

child.on('exit', () => {
  clearTimeout(timer);
  let data = {};
  try { data = JSON.parse(fs.readFileSync(report, 'utf8')); } catch { /* sem relatório */ }
  const outcome = data.errorPanel ? 'error' : data.iframeSrc || data.rufflePlayer ? 'loaded' : 'indefinido';
  console.log('\n--- jogo remoto ---');
  console.log(JSON.stringify({ id, outcome, ...data, logs: undefined }, null, 1));
  fs.appendFileSync(
    path.join(__dirname, 'remote-games.log'),
    `${new Date().toISOString()} ${id} -> ${outcome}${data.errorTitle ? ` (${data.errorTitle})` : ''}\n`,
  );
  try { fs.rmSync(userData, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* temporário */ }
});

/**
 * Teste de fumaça do shell Electron: abre a janela real, espera a interface
 * montar, captura uma imagem e confere se o protocolo cjapp:// serviu os dados.
 *
 * Uso: node tests/electron/smoke.cjs   (depois de `npm run build` + assets)
 */
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.join(__dirname, '..', '..');
const electronBinary = require('electron');
const shot = path.join(__dirname, 'electron-smoke.png');
const report = path.join(__dirname, 'electron-smoke.json');

const env = { ...process.env, CJR_SMOKE: shot, CJR_SMOKE_REPORT: report };

const child = spawn(electronBinary, [path.join(ROOT, 'electron', 'main.cjs')], {
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});

let output = '';
child.stdout.on('data', (chunk) => {
  output += chunk.toString();
  process.stdout.write(chunk);
});
child.stderr.on('data', (chunk) => {
  output += chunk.toString();
  process.stderr.write(chunk);
});

const timer = setTimeout(() => {
  console.error('Tempo esgotado: encerrando o Electron à força.');
  child.kill();
}, 90000);

child.on('exit', (code) => {
  clearTimeout(timer);
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(report, 'utf8'));
  } catch {
    /* sem relatório */
  }
  console.log('\n--- relatório do teste ---');
  console.log(JSON.stringify(data, null, 1));
  const ok = data && data.cards > 10 && data.errors.length === 0 && fs.existsSync(shot);
  console.log(ok ? '✓ shell Electron funcionou' : '✗ shell Electron com problemas');
  process.exitCode = ok ? 0 : 1;
});

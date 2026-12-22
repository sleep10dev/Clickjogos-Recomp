#!/usr/bin/env node
/**
 * Compila o APK Android usando o Gradle do projeto Capacitor.
 *
 * Cuidados:
 *  - usa o JDK 21 (o AGP atual não aceita JDK 25);
 *  - passa o ANDROID_HOME explicitamente caso não esteja no ambiente;
 *  - falha com mensagem clara quando falta SDK ou JDK.
 *
 * Uso: node tools/build-android.mjs [debug|release]
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID = path.join(ROOT, 'android');
const mode = process.argv[2] === 'release' ? 'release' : 'debug';

function findJdk21() {
  if (process.env.JAVA_HOME && existsSync(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'))) {
    const version = process.env.JAVA_HOME.match(/jdk-(\d+)/);
    if (!version || Number(version[1]) === 21) return process.env.JAVA_HOME;
  }
  const roots = ['C:\\Program Files\\Microsoft', 'C:\\Program Files\\Java', '/usr/lib/jvm'];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const candidate = readdirSync(root).find((name) => /jdk-?21/.test(name));
    if (candidate) return path.join(root, candidate);
  }
  return null;
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    'C:\\Users\\' + (process.env.USERNAME || '') + '\\AppData\\Local\\Android\\Sdk',
    path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk'),
  ].filter(Boolean);
  return candidates.find((dir) => existsSync(path.join(dir, 'platform-tools'))) || null;
}

const javaHome = findJdk21();
const sdk = findSdk();

if (!existsSync(ANDROID)) {
  console.error('Projeto Android ausente. Rode "npx cap add android" primeiro.');
  process.exit(1);
}
if (!javaHome) {
  console.error('JDK 21 não encontrado. Instale o JDK 21 ou defina JAVA_HOME para ele.');
  process.exit(1);
}
if (!sdk) {
  console.error('Android SDK não encontrado. Defina ANDROID_HOME apontando para o SDK.');
  process.exit(1);
}

console.log(`› JDK: ${javaHome}`);
console.log(`› SDK: ${sdk}`);
console.log(`› Tarefa: assemble${mode === 'release' ? 'Release' : 'Debug'}`);

const isWindows = process.platform === 'win32';
const gradle = path.join(ANDROID, isWindows ? 'gradlew.bat' : 'gradlew');

const child = spawn(gradle, [`assemble${mode === 'release' ? 'Release' : 'Debug'}`, '--no-daemon'], {
  cwd: ANDROID,
  env: { ...process.env, JAVA_HOME: javaHome, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk },
  shell: isWindows,
  stdio: 'inherit',
});

child.on('exit', (code) => {
  if (code !== 0) {
    console.error(`Gradle terminou com código ${code}`);
    process.exitCode = code ?? 1;
    return;
  }
  const outDir = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', mode);
  const files = existsSync(outDir) ? readdirSync(outDir).filter((file) => file.endsWith('.apk')) : [];
  if (!files.length) {
    console.error('Build concluído mas nenhum APK foi encontrado.');
    process.exitCode = 1;
    return;
  }
  for (const file of files) console.log(`✓ ${path.join(outDir, file)}`);
});

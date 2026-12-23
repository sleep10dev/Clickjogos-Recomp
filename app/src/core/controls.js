/**
 * Perfis de controles para jogos que dependem de teclado.
 *
 * O catálogo do Click Jogos é feito de fichas que apontam para iframes de
 * portais externos — não há arquivo de jogo para inspecionar. Por isso a
 * classificação usa evidência textual (descrição/ficha) e, só como sugestão,
 * o gênero do jogo. Nada é aplicado sem que o perfil diga de onde veio:
 *
 *   documented  → a ficha descreve as teclas (setas, WASD, espaço…)
 *   suggested   → gênero de movimento (corrida, tiro, ação) sem texto explícito
 *
 * O gerador (`tools/build-controls.mjs`) grava o resultado em
 * `data/controls.json`; a interface só lê esse arquivo.
 */

/** Teclas suportadas: nome lógico → evento de teclado e código Android. */
export const KEY_DEFS = {
  Up: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, android: 'DPAD_UP', label: '↑' },
  Down: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, android: 'DPAD_DOWN', label: '↓' },
  Left: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, android: 'DPAD_LEFT', label: '←' },
  Right: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, android: 'DPAD_RIGHT', label: '→' },
  Space: { key: ' ', code: 'Space', keyCode: 32, android: 'SPACE', label: 'A' },
  Shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16, android: 'SHIFT_LEFT', label: 'B', location: 1 },
  Ctrl: { key: 'Control', code: 'ControlLeft', keyCode: 17, android: 'CTRL_LEFT', label: 'C', location: 1 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, android: 'ENTER', label: 'OK' },
  Esc: { key: 'Escape', code: 'Escape', keyCode: 27, android: 'ESCAPE', label: 'esc' },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9, android: 'TAB', label: 'tab' },
};

for (let code = 65; code <= 90; code += 1) {
  const letter = String.fromCharCode(code);
  KEY_DEFS[letter] = { key: letter.toLowerCase(), code: `Key${letter}`, keyCode: code, android: letter, label: letter };
}
for (let code = 48; code <= 57; code += 1) {
  const digit = String.fromCharCode(code);
  KEY_DEFS[digit] = { key: digit, code: `Digit${digit}`, keyCode: code, android: digit, label: digit };
}

/** Layouts disponíveis, na ordem em que aparecem na interface. */
export const LAYOUTS = {
  L1: { id: 'L1', name: 'D-pad + ação', hint: 'Setas à esquerda, botão de ação à direita.' },
  L2: { id: 'L2', name: 'D-pad + 2 ações', hint: 'Setas, ação e um segundo botão (correr, frear, habilidade).' },
  L3: { id: 'L3', name: 'D-pad + 3 ações', hint: 'Setas e três botões, para jogos com tiro e habilidade.' },
  L4: { id: 'L4', name: 'Dois D-pads', hint: 'Dois jogadores no mesmo aparelho: setas e WASD.' },
  L5: { id: 'L5', name: 'D-pad + confirmar', hint: 'Setas com Enter e Esc para menus e jogos de turno.' },
  L6: { id: 'L6', name: 'D-pad + atalhos', hint: 'Setas, ações e números de 1 a 9 para trocar de arma/item.' },
};

/** Categorias em que o movimento costuma ser por teclado (usado só como sugestão). */
const MOVEMENT_CATEGORIES = new Set([
  'jogos-de-corrida',
  'jogos-de-carros',
  'jogos-de-tiro',
  'jogos-de-acao',
  'jogos-de-aventura',
  'jogos-3d',
  'jogos-de-plataforma',
  'jogos-classicos',
  'jogos-arcade',
  'jogos-de-luta',
  'jogos-de-esportes',
  'minecraft',
  'multiplayer',
]);

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Extrai as teclas citadas na ficha do jogo.
 * Devolve `null` quando não há menção a teclado.
 */
export function keysFromText(text) {
  const raw = normalize(text);
  if (!raw.trim()) return null;
  const keys = new Set();
  const citaTeclado = /seta|tecla|teclado|wasd|barra de espaco|shift|ctrl|enter/.test(raw);

  if (/seta/.test(raw)) {
    keys.add('Left');
    keys.add('Right');
    keys.add('Up');
    keys.add('Down');
  }
  if (/wasd|w\s*,\s*a\s*,\s*s|\bw a s d\b/.test(raw)) {
    ['W', 'A', 'S', 'D'].forEach((key) => keys.add(key));
  }
  if (/barra de espaco|tecla de espaco|tecla espaco|espaco para|com a tecla espaco/.test(raw)) keys.add('Space');
  if (/\bshift\b/.test(raw)) keys.add('Shift');
  if (/\bctrl\b|tecla control/.test(raw)) keys.add('Ctrl');
  if (/\benter\b|tecla enter/.test(raw)) keys.add('Enter');
  if (/\besc\b|tecla escape/.test(raw)) keys.add('Esc');

  if (!keys.size) {
    if (!citaTeclado) return null;
    // A ficha cita teclado sem nomear teclas: assume o esquema mais comum.
    ['Left', 'Right', 'Up', 'Down', 'Space'].forEach((key) => keys.add(key));
  }
  return [...keys];
}

/** Indica se a ficha descreve controles de mouse/toque (sem teclado). */
export function mentionsPointer(text) {
  const raw = normalize(text);
  return /mouse|cursor|clique|clicar|arrast|toque na tela|toque e arraste/.test(raw);
}

/**
 * Classifica um jogo do catálogo.
 * @returns {{keys: string[], confidence: 'documented'|'suggested'}|null}
 */
export function classifyGame(game) {
  const text = [game?.title, game?.headline, game?.description].filter(Boolean).join(' ');
  const keys = keysFromText(text);
  if (keys && keys.length) return { keys, confidence: 'documented' };
  if (mentionsPointer(text)) return null;
  const category = game?.category?.slug || '';
  if (MOVEMENT_CATEGORIES.has(category)) {
    return { keys: ['Left', 'Right', 'Up', 'Down', 'Space'], confidence: 'suggested' };
  }
  return null;
}

/** Monta a descrição do layout a partir das teclas: D-pads, ações e atalhos. */
export function buildProfile(keys = []) {
  const set = new Set(keys);
  const arrows = ['Left', 'Right', 'Up', 'Down'].filter((key) => set.has(key));
  const wasd = ['W', 'A', 'S', 'D'].filter((key) => set.has(key));
  const move = arrows.length >= 2 ? arrows : wasd.length >= 2 ? wasd : ['Left', 'Right', 'Up', 'Down'];
  const move2 = arrows.length >= 2 && wasd.length >= 2 ? wasd : null;

  const actions = [];
  if (set.has('Space')) actions.push('Space');
  if (set.has('Shift')) actions.push('Shift');
  if (set.has('Ctrl')) actions.push('Ctrl');
  const extras = [];
  if (set.has('Enter')) extras.push('Enter');
  if (set.has('Esc')) extras.push('Esc');
  if (set.has('Tab')) extras.push('Tab');

  const grid = keys.filter((key) => /^[0-9]$/.test(key)).slice(0, 6);

  // Ficha que só nomeia as setas: oferece o botão de ação mais comum (Espaço),
  // porque pular/atirar raramente está descrito e o botão extra não atrapalha.
  if (!actions.length && !extras.length && !grid.length) actions.push('Space');

  let layout = 'L1';
  if (move2) layout = 'L4';
  else if (grid.length) layout = 'L6';
  else if (actions.length >= 3) layout = 'L3';
  else if (actions.length === 2) layout = 'L2';
  else if (!actions.length && (extras.length || move.every((key) => /^[A-Z]$/.test(key)))) layout = 'L5';
  else if (!actions.length && extras.length) layout = 'L5';

  return { layout, move, move2, actions, extras, grid };
}

/** Procura o perfil de um jogo no mapa gerado (ou devolve null). */
export function resolveControls(game, map) {
  if (!game || !map) return null;
  const entry = map[game.id] || map[game.slug];
  if (!entry) return null;
  return { ...buildProfile(entry.keys || []), keys: entry.keys || [], confidence: entry.confidence || 'documented' };
}

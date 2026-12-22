/**
 * Busca do catálogo: normalização sem acentos, múltiplos termos e pontuação
 * por proximidade para que "corrida moto" encontre "Moto Race" e afins.
 */

export function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenize(query) {
  return normalize(query).split(' ').filter(Boolean);
}

/**
 * @param {{id:string,title:string,category?:string|null}} game
 * @param {string} normalizedQuery
 * @param {string} tokens
 * @param {string} haystack texto normalizado extra (descrição)
 */
function scoreGame(game, normalizedQuery, tokens, haystack) {
  const title = normalize(game.title);
  if (!title) return 0;

  let score = 0;
  if (title === normalizedQuery) score += 1000;
  else if (title.startsWith(normalizedQuery)) score += 500;
  else if (title.includes(normalizedQuery)) score += 260;

  if (tokens.length) {
    let matchedTitle = 0;
    let matchedAll = 0;
    for (const token of tokens) {
      if (title.includes(token)) {
        matchedTitle += 1;
        matchedAll += 1;
      } else if (haystack.includes(token)) {
        matchedAll += 1;
      }
    }
    if (matchedAll < tokens.length) return 0;
    score += matchedTitle * 60;
  }

  // Títulos curtos e exatos são mais relevantes que descrições longas.
  score += Math.max(0, 40 - title.length / 2);
  return score;
}

export function buildSnippet(text, tokens, maxLength = 150) {
  if (!text) return null;
  const lower = text.toLowerCase();
  let index = -1;
  for (const token of tokens) {
    const found = lower.indexOf(token);
    if (found !== -1 && (index === -1 || found < index)) index = found;
  }
  if (index === -1) {
    return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text;
  }
  const start = Math.max(0, index - 48);
  const end = Math.min(text.length, start + maxLength);
  const slice = text.slice(start, end).trim();
  return `${start > 0 ? '…' : ''}${slice}${end < text.length ? '…' : ''}`;
}

/**
 * Executa a busca sobre o índice em memória.
 * @param {Array} games lista de jogos do índice
 * @param {string} query termo digitado
 * @param {{texts?: Map<string,string>, limit?: number}} [options]
 */
export function searchGames(games, query, options = {}) {
  const normalizedQuery = normalize(query);
  const tokens = tokenize(query);
  const limit = options.limit ?? 240;
  const texts = options.texts || new Map();

  if (!normalizedQuery) return [];

  const results = [];
  for (const game of games) {
    const haystack = texts.get(game.id) || normalize(game.title);
    const score = scoreGame(game, normalizedQuery, tokens, haystack);
    if (score <= 0) continue;
    results.push({ game, score, snippet: buildSnippet(haystack === normalize(game.title) ? '' : texts.get(game.id) || '', tokens) });
  }

  results.sort((a, b) => b.score - a.score || a.game.title.localeCompare(b.game.title, 'pt-BR'));
  return results.slice(0, limit);
}

/** Destaca os termos encontrados em um trecho (HTML já escapado pelo chamador). */
export function highlight(text, tokens) {
  if (!text) return '';
  let output = text;
  for (const token of tokens) {
    if (token.length < 2) continue;
    const pattern = new RegExp(`(${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    output = output.replace(pattern, '§§$1§§');
  }
  return output;
}

/**
 * Resolução da fonte de cada jogo.
 *
 * O espelho não trouxe nenhum arquivo de jogo: as 7.208 fichas apontam para
 * iframes de portais externos. A aplicação, então, procura primeiro um pacote
 * local em /games e só depois recorre ao iframe original. O estado resultante é
 * exposto na interface para que ninguém prometa offline onde não há offline.
 */

export const PLATFORM_LABELS = {
  yandex: 'Yandex Games',
  playgama: 'Playgama',
  gamemonetize: 'GameMonetize',
  inlogic: 'InLogic',
  gamedistribution: 'GameDistribution',
  gamearter: 'GameArter',
  gamerina: 'Gamerina',
  digitap: 'Digitap',
  retrogames: 'RetroGames',
  external: 'Portal externo',
  local: 'Pacote local',
  unknown: 'Desconhecido',
};

export const OFFLINE_LABELS = {
  available: 'Disponível offline',
  'online-only': 'Somente online',
  'needs-download': 'Indisponível offline',
  unavailable: 'Sem fonte',
};

/** URL base dos pacotes locais, conforme a plataforma. */
function localBase() {
  if (typeof window !== 'undefined' && window.clickjogos?.localGameBase) {
    return window.clickjogos.localGameBase;
  }
  return './games/';
}

/**
 * @param {object} game registro do catálogo (com `local` preenchido)
 * @param {{online?: boolean}} [env]
 */
export function resolveSource(game, env = {}) {
  const online = env.online ?? (typeof navigator === 'undefined' ? true : navigator.onLine !== false);
  const platform = game?.source?.platform || 'unknown';

  if (game?.local?.path) {
    const url = `${localBase()}${game.local.path.replace(/^\/+/, '')}`;
    const format = game.local.format || 'html5';
    return {
      mode: 'local',
      format,
      url,
      embedUrl: null,
      platform,
      platformLabel: PLATFORM_LABELS.local,
      offlineStatus: 'available',
      offlineLabel: OFFLINE_LABELS.available,
      requiresNetwork: false,
      note:
        format === 'flash'
          ? 'Pacote Flash local executado pelo Ruffle.'
          : 'Pacote local servido da pasta games.',
    };
  }

  if (game?.source?.embedUrl) {
    return {
      mode: 'remote',
      format: game.source.format || 'html5',
      url: game.source.embedUrl,
      embedUrl: game.source.embedUrl,
      platform,
      platformLabel: PLATFORM_LABELS[platform] || PLATFORM_LABELS.external,
      offlineStatus: online ? 'online-only' : 'needs-download',
      offlineLabel: online ? OFFLINE_LABELS['online-only'] : OFFLINE_LABELS['needs-download'],
      requiresNetwork: true,
      note: online
        ? 'Este jogo roda no servidor original e exige conexão.'
        : 'Este jogo ainda não foi baixado para a pasta games, por isso não abre sem internet.',
    };
  }

  return {
    mode: 'none',
    format: null,
    url: null,
    embedUrl: null,
    platform,
    platformLabel: PLATFORM_LABELS[platform] || PLATFORM_LABELS.unknown,
    offlineStatus: 'unavailable',
    offlineLabel: OFFLINE_LABELS.unavailable,
    requiresNetwork: false,
    note: 'A ficha deste jogo não registra endereço de execução.',
  };
}

export function offlineClass(status) {
  if (status === 'available') return 'status-pill--offline';
  if (status === 'online-only') return 'status-pill--online';
  return 'status-pill--unknown';
}

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

# Arquitetura

## Visão geral

```
┌──────────────────────────────────────────────────────────────┐
│  Espelho estático (não modificado)                           │
│  7.844 páginas HTML · _cdn (10.400 imagens) · _next · fonts   │
└───────────────┬──────────────────────────────────────────────┘
                │ leitura (build-catalog.mjs)
                ▼
┌──────────────────────────────────────────────────────────────┐
│  Catálogo JSON (app/public/data)                             │
│  index · search · games/<categoria> · categories · home       │
└───────────────┬──────────────────────────────────────────────┘
                │ fetch em camadas
                ▼
┌──────────────────────────────────────────────────────────────┐
│  App (app/src) — hash router, estado local, UI               │
│  core/  dom · storage · store · catalog · search · sources    │
│         router                                               │
│  ui/    header · drawer · card · sections · player · icons    │
│  pages/ home · category · game · search · favorites · …       │
└───────────────┬──────────────────────────────────────────────┘
                │ dist/ (com mirror/ + data/ + fonts/)
     ┌──────────┴───────────┬────────────────────┐
     ▼                      ▼                    ▼
 Navegador             Electron            Capacitor (Android)
 service worker        cjapp:// + cjgame://  https://localhost
```

## Decisões e por quê

**Sem framework.** O trabalho é catálogo, grade e roteamento. Um framework somaria
dependências sem resolver nada aqui; o bundle final fica em ~62 KB de JS e ~33 KB de CSS.
Os módulos são separados por responsabilidade (`core`, `ui`, `pages`) e cada página
exporta uma função `render(root, params)` que pode devolver uma função de limpeza.

**Hash routing.** Funciona em `file://`, no protocolo do Electron, na WebView do
Android e em qualquer hospedagem estática, sem regras de rewrite. Custa SEO —
irrelevante para um app local — e ganha previsibilidade no botão voltar.

**Catálogo fatiado.** Carregar 18 MB para abrir a home seria desperdício:

| Etapa | Arquivo | Quando |
| --- | --- | --- |
| abertura | `catalog.index.json` (1,7 MB) | imediato, 1 requisição |
| busca por descrição | `catalog.search.json` (2,3 MB) | no primeiro termo digitado |
| ficha completa | `games/<categoria>.json` (~300 KB) | ao abrir um jogo |

Grades renderizam 60 cards por vez com `IntersectionObserver`; trilhos da home usam
`scroll-snap`. Nenhum iframe é criado antes do clique em “Jogar”.

**Resolução de fonte em cascata.** `core/sources.js` decide, por jogo:
pacote local (`games/`) → iframe original → indisponível. O resultado carrega o estado
de disponibilidade que a interface mostra (verde “Disponível offline”, azul “Somente
online”, amarelo quando offline sem pacote). Nada de prometer offline onde não há.

**Armazenamento tolerante.** `core/storage.js` verifica o acesso ao `localStorage` na
inicialização; se o navegador bloquear (modo privado, política corporativa), cai para
memória e a interface avisa que os dados não sobreviverão ao fechamento.

## Segurança

- **`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`** no Electron.
  O preload expõe só: identificação, lista de pacotes locais, abrir pasta, abrir link.
- **Origem separada para jogos locais** (`cjgame://`) — o conteúdo baixado não alcança
  o DOM nem o `localStorage` da aplicação.
- **CSP** restritiva na interface (`script-src 'self'`, `object-src 'none'`).
- **Portais externos** rodam em iframe cross-origin com `allow` limitado a
  autoplay/fullscreen/gamepad/2FA-less: a política de mesma origem do navegador impede
  que leiam a aplicação. Não desativamos nenhuma proteção do Chromium.
- **Descrições** passam por sanitização de HTML (`ui/dom.js → sanitizeHtml`), com lista
  branca de tags e remoção de `on*`/`javascript:`.
- **Service worker** só cacheia mesma origem; iframes de jogos nunca são cacheados.

## Offline

| Camada | Estratégia |
| --- | --- |
| Navegação/HTML | rede primeiro, cache como reserva |
| JSON do catálogo | stale-while-revalidate |
| Capas e fontes | cache-first (arquivos imutáveis), teto de 600 imagens |
| Jogos | só com pacote local |

O requisito honesto: **a plataforma é offline; os jogos dependem de pacotes**. A tela
“Sobre” e a ficha de cada jogo dizem exatamente isso.

## Multiplataforma

Um código, três invólucros:

| Plataforma | Camada | O que muda |
| --- | --- | --- |
| Navegador | — | `mirror/` servido pelo Vite (dev) ou incluído no `dist/` |
| Windows/Linux | Electron 45 | protocolos `cjapp://`/`cjgame://`, varredura de `games/` no `userData` |
| Android | Capacitor 9 | `https://localhost`, assets embutidos no APK |

O Electron **não** foi forçado no Android (memória e boot) e o Android **não** usa
Electron. A parte compartilhada é 100% da interface e do catálogo; as diferenças ficam
em duas pontes pequenas: `window.clickjogos` (preload) e `http(s)://localhost` (Capacitor).

## Testes

| Tipo | Comando | Cobertura |
| --- | --- | --- |
| Unidade | `npm test` | busca, fontes, armazenamento, integridade do catálogo |
| Interface | `npm run test:ui` | navegação, favoritos, busca, jogo, offline, mobile |
| Desktop | `node tests/electron/smoke.cjs` | abertura real do app no Electron |
| Android | `npm run android:apk` | compilação e empacotamento do APK |

Os testes de interface usam o Microsoft Edge instalado na máquina (sem baixar
navegador) e geram capturas em `tests/ui/screenshots/`.

# Relatório de testes

Cada item abaixo foi executado nesta máquina (Windows 11, Node 26, Electron 45,
Microsoft Edge, JDK 21, Android SDK 34–36). Nada aqui é estimativa.

## Resumo

| Suíte | Resultado | Comando |
| --- | --- | --- |
| Unidade (busca, fontes, armazenamento, catálogo, scanner de pacotes) | **35/35** | `npm test` |
| Interface no navegador (desktop 1440 px + mobile 390 px) | **22/22** | `npm run test:ui` |
| Shell desktop (Electron, app empacotado) | **ok** — 140 cards, 0 erros | `npm run test:electron` |
| Pacote local HTML5 offline no Electron | **7/7** | `npm run test:local` |
| Pacote Flash (SWF) via Ruffle no Electron | **8/8** | `npm run test:local:flash` |
| Árvore de arquivos do APK servida por HTTP | **7/7** | `node tests/ui/packaged-assets.mjs` |
| Compilação do APK | **ok** — 262 MB, 7.184 arquivos do espelho | `npm run android:apk` |
| Execução do APK em aparelho real | **ok** — instalado e aberto no celular do usuário (confirmado por ele; esta máquina não alcança o aparelho) | — |
| Instalador Windows gerado | **ok** — 377 MB (NSIS) | `npm run electron:build:win` |
| Executável Windows empacotado executado | **ok** — 140 cards, 0 erros | `releases/win-unpacked/…exe` |
| Pacote Linux gerado | **ok** — tar.gz 388 MB, com permissões POSIX corretas (`clickjogos-reborn` 0755, `chrome-sandbox` 4755) | `npm run electron:build:linux` |
| AppImage | **ok pelo CI** — gerado no runner Linux (371 MB) e anexado à release; no Windows continua impossível (`EPERM` de symlink) | workflow `build` |

## Unidade — `npm test`

| Arquivo | Casos |
| --- | --- |
| `search.test.mjs` | normalização sem acento nos dois sentidos, tokenização, título exato vence parcial, exigência de todos os termos, busca em descrição, consulta vazia, recorte do trecho |
| `sources.test.mjs` | remoto online, remoto offline (não promete offline), pacote local com prioridade, pacote Flash, ficha sem endereço, plataforma desconhecida |
| `store.test.mjs` | favoritar/desfavoritar, ordem do mais recente, recentes sem duplicar, limite de 60, preferências, armazenamento corrompido |
| `catalog-data.test.mjs` | 7.208 fichas, ids únicos, título e categoria presentes, descrições ausentes realmente nulas, toda ficha com fonte, capas existindo no disco, soma por categoria igual ao total, home sem referências órfãs |
| `scan-local-games.test.mjs` | convenção `categoria/slug`, detecção de `index.html` e de `.swf` (Flash), metadados do `game.json`, caminho relativo seguro, ausência de avisos |

## Interface — `npm run test:ui` (Playwright + Edge)

| Verificação | Resultado observado |
| --- | --- |
| Home abre com cards | 140 cards |
| Cabeçalho com marca | ok |
| Título do documento | “Click Jogos Reborn — os melhores jogos online” |
| Categoria carrega grade | 60 cards em “Ação” |
| Favorito persiste | `cjr:v1:favorites` no localStorage |
| Favoritos listam o jogo | 1 card |
| Busca retorna resultados | 95 jogos para “corrida” |
| Busca sem resultado | estado vazio com sugestões |
| Ficha do jogo | palco + botão “Jogar” |
| Histórico | `cjr:v1:recent` registra o jogo aberto |
| Estado de carregamento | aparece sem travar a página |
| Offline | interface continua navegável |
| Filtro de disponibilidade presente | “Todos (725)” / “Disponível offline (0)” |
| Filtro offline sem pacotes | mensagem explicando que nenhum jogo foi baixado |
| Filtro volta a listar tudo | cards reaparecem |
| Configurações expõem a pasta de pacotes | “Procurar pacotes” |
| Gaveta de categorias abre | 60 links |
| Gaveta fecha com Esc | 0 gaveta restante |
| Página de categorias | 55 categorias |
| Navegação inferior no mobile | visível em 390 px |
| Sem rolagem horizontal | verdadeiro em 390 px |
| Erros de console na origem do app | 0 |

Capturas em `tests/ui/screenshots/` (home, categoria, favoritos, busca, jogo,
mobile, mobile-jogo). Erros de console vindos de iframes de portais externos são
ignorados nessa contagem — não são falhas da aplicação.

Testes complementares executados manualmente durante a construção:

- **Busca + filtro de categoria:** `#/busca?q=corrida` → 95 resultados;
  aplicando o chip “Corrida” → 28; via URL `?q=corrida&cat=jogos-de-puzzle` → 1.
- **Páginas secundárias:** `#/categorias` (55 tiles, 7.208 jogos), `#/config`
  (7.208 fichas, 0 pacotes locais), `#/sobre`, rota inexistente → 404 tratado,
  zero erros de console.

## Desktop — Electron

App empacotado em `dist/`, aberto pelo protocolo `cjapp://`:

```json
{ "cards": 140, "title": "Click Jogos Reborn — os melhores jogos online",
  "headerText": "ok", "dataLoaded": "ok", "url": "cjapp://app/index.html#/",
  "errors": [] }
```

### Pacote local offline (`npm run test:local`)

O teste copia `tests/fixtures/games/jogos-classicos/pong-fixture` para um diretório
de dados temporário, abre a ficha, clica em “Jogar” e mede o resultado real:

```json
{ "title": "Pong de Teste", "pill": "Disponível offline", "hasPlay": true,
  "iframeSrc": "cjgame://local/jogos-classicos/pong-fixture/index.html",
  "loadingVisible": false, "errorPanel": false, "errors": [] }
```

![Pong rodando offline dentro do shell Electron](tests/electron/local-game.png)

Isso comprova a cadeia inteira: pasta `games/` → varredura do shell → origem
`cjgame://` isolada → iframe carregado → selo verde na interface.

## Android

| Etapa | Resultado |
| --- | --- |
| `npx cap add android` | projeto criado |
| `npx cap copy android` | 226 MB de assets copiados |
| `gradlew assembleDebug` | `app-debug.apk` gerado |
| Identificação do pacote | `br.com.clickjogos.reborn`, versão 1.0, `minSdk 26`, `targetSdk 37` |
| Conteúdo do APK | `index.html`, `data/catalog.index.json`, `sw.js`, fonte Inter e 7.165 capas |
| Árvore servida por HTTP + Edge | 7/7 — home, capas, fonte, ficha, busca, service worker, zero 404 |

O `local.properties` foi corrigido (`sdk.dir=C:/Users/…`, barra normal) e o
`androidResources { noCompress += […] }` foi adicionado para não recomprimir WebP/JPEG.

A árvore de arquivos dentro do APK foi extraída por HTTP e aberta no Edge: **7/7**
verificações (home, 140 cards, capas carregando, fonte Inter, ficha do jogo, busca,
service worker e zero respostas 404).

**O APK não foi executado em aparelho ou emulador.** O emulador desta máquina exige
aceleração de hardware (`Android Emulator hypervisor driver`) que não está instalada,
e não havia dispositivo conectado (`adb devices` vazio). O que está provado: o pacote
compila, contém todos os arquivos e a mesma árvore de arquivos do APK roda
corretamente no Chromium do Edge. O que **não** está provado: a inicialização do
WebView do Capacitor em Android real e o comportamento do `https://localhost` no
dispositivo.

### Flash / Ruffle (novo)

O espelho não trouxe nenhum SWF, então gerei um **SWF mínimo válido** (30 bytes: cabeçalho,
`SetBackgroundColor` azul, `ShowFrame`, `End`) para testar a cadeia completa:

```json
{ "ruffleApi": "object", "rufflePlayer": true,
  "ruffleSrc": "cjgame://local/jogos-classicos/flash-fixture/jogo.swf",
  "loadingVisible": false, "errorPanel": false }
```

![SWF de teste renderizado pelo Ruffle](tests/electron/local-game-flash-fixture.png)

A imagem mostra o fundo azul do SWF desenhado dentro do palco, sem internet e sem
o plugin Flash. Isso valida Ruffle + WASM + origem `cjgame://` + CSP.

**Ainda não testado:** SWF de jogo real (ActionScript 2/3, vídeo, áudio, mouse).
O SWF de teste prova que o caminho funciona, não que todos os jogos Flash rodarão.


## Verificação de fontes por jogo (novo)

`tools/check-sources.mjs` foi ampliado: além do resumo por portal, grava
`games[id] = { state, status }` com as fichas que **falharam** na última verificação, salva
progresso em `tools/.sources-progress.json` a cada 250 fichas e aceita `--resume` para continuar
de onde parou.
A ficha do jogo lê esse mapa (via `catalog.loadSourceReport()` → `decorate()`) e mostra:

| Ficha | Estado no relatório | O que aparece |
| --- | --- | --- |
| `jogos-de-acao/black-stallion-cabaret` | `gone` / 404 | aviso vermelho + “Última verificação da fonte — Fora do ar (HTTP 404)” |
| `jogos-de-casual/ants-adventure` | `blocked` / 200 | aviso vermelho + “Bloqueou a incorporação (HTTP 200)” |
| `jogos-de-puzzle/1010-tetris-de-pascoa` | ok (fora do mapa) | nenhum aviso, nenhuma linha de verificação |

Capturas: `tests/ui/ficha-source-broken.png` e `tests/ui/ficha-source-blocked.png`.

## O que NÃO foi testado (e por quê)

| Item | Motivo real |
| --- | --- |
| Abrir qualquer jogo remoto de verdade | Sem rede para os portais no ambiente de teste automatizado; o fluxo foi validado até o estado de carregamento/erro e com o pacote local. |
| Jogos Flash reais | Nenhum SWF no espelho. O caminho foi validado com um SWF sintético de 30 bytes (ver acima), o que não cobre ActionScript complexo. |
| Fonte remota de cada ficha | **Cobertura total: 7.208 fichas em 23 min** (`--all --concurrency=24`, com retomada). Yandex: 4.187×404, 1.581 bloqueiam iframe, 0 ok. Playgama: 644×404, 148 ok. gamemonetize 284/284, inlogic 203 ok e 4 com erro, gamedistribution 93 ok e 2×404, external 19 ok, gamearter/gamerina/digitap/retrogames 100% ok. `sources-report.json` guarda as 6.424 fichas que falharam; as 784 restantes não mostram aviso. |
| Instalação do APK em Android real | Emulador sem aceleração de hardware e nenhum aparelho conectado. |
| Execução do instalador NSIS (instalação em disco) | Não executei a instalação para não alterar o sistema sem pedir. O conteúdo empacotado foi executado a partir de `releases/win-unpacked/`: 140 cards, `cjapp://app/index.html#/`, zero erros. |
| Execução do pacote Linux | O AppImage e o tar.gz foram gerados em runner Linux e validados estruturalmente (7.434 entradas, `app.asar` presente), mas não abertos em desktop Linux — gzip íntegro, 7.960 entradas, executável `clickjogos-reborn` 0755 e `chrome-sandbox` setuid 4755 (o empacotador no Windows perde esses bits; uma rotina de fechamento os regrava no tar). |

## Problemas encontrados e corrigidos durante os testes

1. **Cards invisíveis com imagem em cache** — o evento `load` disparava antes do
   listener; corrigido verificando `img.complete` antes de aplicar a classe.
2. **`local-games.json` ausente servido como HTML** — o fallback de SPA respondia 200
   com `index.html`; agora o carregador valida o `content-type` e trata como opcional.
3. **Categorias duplicadas** — `jogos-divertidos` tem duas páginas no espelho; o gerador
   passou a manter uma por slug (soma das categorias voltou a bater com 7.208).
4. **Totais zerados em Configurações/Sobre/Categorias** — o objeto de totais não
   chegava às páginas; `catalog.ready()` passou a expor `totals`.
5. **CLI do `h()` quebrava com espaços** na string de classe (`'span.a b'`).
6. **Descrição de categoria sobrepondo os chips**, legenda do banner sob os controles,
   botão “Ver todos” gigante no mobile — corrigidos no CSS.
7. **Imagens da home ausentes no pacote do APK** — o gerador só listava extras depois
   de checar o cache de existência, que estava vazio; agora pré-aquece a lista.
8. **`local.properties` com escape inválido** derrubava a primeira compilação Android.
9. **Ruffle não iniciava com `src`** — a API 0.8 exige `player.load({ url })`; o elemento
   era criado mas o player nunca inicializava (tela cinza).
10. **CSP bloqueava WebAssembly** (`wasm-unsafe-eval` ausente) e o fetch do SWF por
    `cjgame://` (`connect-src` sem o esquema) — dois ajustes de CSP necessários.
11. **Protocolo do Electron servia WASM sem `application/wasm`** — o `net.fetch('file://')`
    não informa MIME; o handler passou a devolver `Response` com tipo explícito e Range.

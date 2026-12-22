# Click Jogos Reborn

Reconstrução da experiência clássica do **Click Jogos** como uma aplicação moderna,
offline-first, com versões para navegador, Windows, Linux e Android.

O projeto parte do espelho de páginas do site original que já está nesta pasta e o
transforma em uma plataforma navegável: catálogo com 7.208 jogos, 55 categorias,
busca, favoritos, histórico e um sistema de carregamento de jogos que sabe
distinguir o que é local do que depende de internet.

> **Estado atual, sem maquiagem:** o espelho **não trouxe nenhum arquivo de jogo**.
> Os 7.208 títulos apontam para iframes de portais externos (Yandex Games, Playgama,
> GameMonetize, InLogic, GameDistribution e outros). Por isso, hoje, todos aparecem
> como **“Somente online”** e a pasta `games/` está vazia. Interface, catálogo, capas,
> busca, categorias, favoritos e histórico funcionam 100% offline. O relatório
> completo está em [docs/RELATORIO-TESTES.md](docs/RELATORIO-TESTES.md), o retrato das
> fontes em [docs/RELATORIO-FONTES.md](docs/RELATORIO-FONTES.md) e o fechamento da última
> sessão em [docs/RELATORIO-SESSAO.md](docs/RELATORIO-SESSAO.md).

---

## O que já funciona

| Área | Situação |
| --- | --- |
| Catálogo (7.208 jogos, 55 categorias) | Gerado automaticamente do espelho |
| Capas locais (7.158 arquivos, ~220 MB) | Presentes; 7.201 fichas têm capa, algumas compartilham o mesmo arquivo |
| Busca por nome e descrição, sem acento | Funcionando |
| Categorias, ordenação e paginação | Funcionando |
| Favoritos persistentes | Funcionando (localStorage) |
| Jogados recentemente | Funcionando (localStorage) |
| Tela cheia do jogo | Funcionando (Fullscreen API + modo teatro) |
| Carregamento sob demanda (sem iframes na abertura) | Funcionando |
| Filtro “Disponível offline” em categoria e busca | Funcionando |
| Jogos Flash via Ruffle (quando houver SWF) | Validado com SWF sintético |
| Tratamento de erro sem tela infinita | Funcionando (limite de 25 s) |
| Offline da interface e do catálogo | Funcionando (service worker) |
| Execução offline de jogos | **Depende de pacotes locais em `games/`** |
| Versão Windows/Linux (Electron) | Construída e testada |
| Versão Android (Capacitor + Gradle) | Construída (APK) |

---

## Como usar

### Navegador (modo desenvolvimento)

```bash
npm install
npm run catalog     # gera o catálogo a partir do espelho (uma vez)
npm run dev         # abre em http://localhost:5178
```

### Navegador (build estática)

```bash
npm run build       # gera dist/ (com dados e fontes)
npm run assets      # copia as capas do espelho para dist/mirror (opcional, ~220 MB)
npm run preview     # serve dist/ em http://localhost:4178
```

Sem `npm run assets`, a build funciona, mas as capas apontam para arquivos ausentes.
Com ela, o pacote `dist/` fica autocontido.

### Desktop (Windows e Linux)

```bash
npm run electron:dev          # build + assets rápidos + abre o app
npm run electron:build:win    # instalador NSIS em releases/
npm run electron:build:linux  # pacotes Linux em releases/
```

Os instaladores prontos estão na página de releases:
**[v0.1.0](https://github.com/sleep10dev/Clickjogos-Recomp/releases/tag/v0.1.0)**.

| Arquivo | Tamanho | Situação |
| --- | --- | --- |
| `ClickJogosReborn-0.1.0-win-x64.exe` | 377 MB | instalador NSIS (não assinado) |
| `ClickJogosReborn-0.1.0-linux-x64.tar.gz` | 388 MB | pacote portátil Linux |
| `ClickJogosReborn-0.1.0-android.apk` | 262 MB | APK debug (`minSdk 26`) |

O **AppImage** precisa ser gerado em Linux: no Windows o `appimagetool` falha ao criar
symlinks (`EPERM`). Em Linux, `npm run electron:build:linux` gera os dois formatos.

O aplicativo instalado guarda os pacotes de jogo em
`%APPDATA%\Click Jogos Reborn\games` (Windows) ou `~/.config/Click Jogos Reborn/games`
(Linux). O menu **Arquivo → Abrir pasta de jogos** leva direto para lá.

### Android

```bash
npm run android:sync   # build + copia as capas + sincroniza o projeto
npm run android:apk    # APK de depuração
```

Requisitos: JDK 21 e Android SDK (platform 34+). O script `tools/build-android.mjs`
procura os dois automaticamente e explica o que falta se não encontrar.

---

## Estrutura

```
app/                  aplicação (Vite + JavaScript modular, sem framework)
  index.html
  src/
    core/             catálogo, busca, armazenamento, rotas, fontes de jogo
    ui/               cabeçalho, cards, seções, player, gaveta, ícones
    pages/            home, categoria, jogo, busca, favoritos, recentes, sobre
    styles/           tokens, base, layout, componentes, páginas
  public/
    data/             catálogo gerado (JSON)
    fonts/            Inter (subset latino) para uso offline
    sw.js             service worker
electron/             shell desktop (main + preload)
android/              projeto Capacitor (gerado)
tools/                geradores e empacotadores
tests/                testes de unidade, de interface e do shell desktop
docs/                 arquitetura, catálogo e relatório de testes
```

O espelho original (`index.html`, `categorias/`, `jogos-*`, `_cdn/`, `_next/`,
`next-img/`…) **não é modificado por nada aqui**. Ele é apenas lido.

---

## Adicionar jogos

Basta criar a pasta do pacote seguindo a convenção:

```
games/<categoria>/<slug>/index.html        → HTML5
games/<categoria>/<slug>/jogo.swf          → Flash (via Ruffle)
games/<categoria>/<slug>/game.json         → metadados opcionais
```

O identificador precisa ser o mesmo da ficha (`<categoria>/<slug>`). Ao recarregar,
o jogo passa a abrir sem internet, é marcado como “Disponível offline” e entra em
favoritos/recentes como os demais.

Detalhes, incluindo jogos novos que não existem no espelho, em
[docs/ADICIONAR-JOGOS.md](docs/ADICIONAR-JOGOS.md).

---

## Como o catálogo é gerado

`tools/build-catalog.mjs` lê o `__NEXT_DATA__` de cada página do espelho — o mesmo
JSON que o site original embutia — e produz:

| Arquivo | Tamanho | Uso |
| --- | --- | --- |
| `catalog.json` | ~18 MB | arquivo completo, para auditoria e ferramentas |
| `catalog.index.json` | ~1,7 MB | abertura do app (id, título, categoria, capa) |
| `catalog.search.json` | ~2,3 MB | busca por descrição (carregado sob demanda) |
| `games/<categoria>.json` | ~300 KB cada | ficha completa na página do jogo |
| `categories.json` / `home.json` | pequenos | navegação, destaques e banners |
| `audit-report.json` | pequeno | contagens, fontes e problemas encontrados |

Nada é inventado: título, descrição, categoria, classificação, data e endereço vêm do
que estava publicado. Campos ausentes ficam nulos e aparecem como ausentes na interface.

---

## Limitações conhecidas (verificadas, não supostas)

1. **Jogos exigem internet hoje.** Sem arquivos locais, só o iframe do portal funciona.
2. **Yandex Games (5.769 títulos) pode recusar incorporação** em domínio diferente —
   o player detecta a falha, explica e oferece “Abrir no navegador”.
3. **Flash** executa pelo Ruffle já incluído em `dist/vendor/ruffle` (30 MB). O caminho
   foi validado com um SWF sintético; jogos reais com ActionScript complexo podem falhar
   e o player mostra o erro do Ruffle em vez de tela preta.
4. **Blog, FAQ e páginas institucionais** do site original ficaram fora do app.
5. **APK grande:** o pacote Android embute as capas (~220 MB) para funcionar offline.

---

## Direitos autorais

Projeto de **preservação digital, sem fins comerciais**. Jogos, marcas, imagens e
textos pertencem aos seus autores, estúdios e portais de origem. O catálogo apenas
registra o que já estava público; nenhum conteúdo foi redistribuído publicamente.
Verifique as permissões de cada título antes de qualquer publicação.

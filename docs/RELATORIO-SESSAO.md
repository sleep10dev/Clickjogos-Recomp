# Relatório da sessão — retomada e fechamento

Data: 21/12/2026 (horário de Brasília). Diretório oficial: `C:\Users\User\Downloads\Projetos\clickjogos-mirror`.

## 1. Onde o desenvolvimento estava

O catálogo e o app já estavam construídos e provados: 7.208 fichas em 55 categorias extraídas do
`__NEXT_DATA__` do espelho, app Vite modular (sem framework), home fiel, busca sem acento,
favoritos e recentes em localStorage, player com Ruffle sob demanda, service worker, shell
Electron (`cjapp://` / `cjgame://`) e projeto Capacitor para Android.

A pendência aberta era a **verificação de fontes por jogo**: o recurso existia na interface, mas
o aviso nunca aparecia. Além disso, `dist/`, o APK e os pacotes em `releases/` estavam defasados
em relação às últimas mudanças em `app/src`.

## 2. O que a auditoria encontrou

1. `app/public/data/sources-report.json` estava com um **relatório sintético** (usado só para
   testar a interface) e `tools/check-sources.mjs` **não gravava o mapa por jogo** — só o resumo
   por portal. Portanto a ficha não tinha de onde ler o estado individual.
2. **Bug real no catálogo**: `cache.sources` não existia no inicializador de `catalog.js`. Como
   `undefined !== null`, `loadSourceReport()` devolvia `undefined` na primeira linha e nunca
   buscava o arquivo; `decorate()` nunca anexava `sourceCheck`. Era essa a causa do aviso ausente.
3. **Bug real no service worker**: o cache de dados guardava qualquer resposta `200`, inclusive o
   `index.html` devolvido por servidor de desenvolvimento para arquivo ausente — envenenando o
   catálogo de forma permanente. A versão subiu para `cjr-v2`.
4. Rótulo enganoso na ficha: um portal que responde `200` mas recusa iframe aparecia como
   “Falhou (HTTP 200)”.

## 3. O que foi concluído nesta sessão

- Mapa por jogo em `tools/check-sources.mjs`: `games[id] = { state, status }` com as fichas que
  falharam, alimentando `docs/RELATORIO-FONTES.md` e a ficha.
- Relatório real gerado (amostra de 40 por portal, 36 s): 77 fichas com falha registradas.
- Aviso “A fonte original não respondeu na última verificação” + linha “Última verificação da
  fonte” funcionando nos três casos: 404, iframe bloqueado e fonte sadia (sem aviso).
- `dist/` reconstruído (7.189 arquivos, 226,6 MB), APK recompilado (262 MB), instalador Windows
  refeito (377 MB), tar.gz Linux refeito (382 MB) e executável empacotado revalidado.
- Documentação de testes e de fontes atualizada com os números finais.

## 4. Arquivos modificados

| Arquivo | Mudança |
| --- | --- |
| `app/src/core/catalog.js` | `sources`/`sourcesGeneratedAt` no cache; `getGame()` aguarda `loadSourceReport()` |
| `app/src/pages/game.js` | `checkLabel()` traduz o estado da verificação (Fora do ar, Bloqueou a incorporação, Não respondeu) |
| `app/public/sw.js` | cache de dados só aceita JSON; `VERSION = 'cjr-v2'` |
| `tools/check-sources.mjs` | mapa por jogo das fichas que falharam + nota no relatório |
| `app/public/data/sources-report.json` | regerado com dados reais (o sintético foi descartado) |
| `docs/RELATORIO-FONTES.md` | regerado + explicação do mapa por jogo |
| `docs/RELATORIO-TESTES.md` | números finais, seção de verificação de fontes, bugs 12 e 13 |

Artefatos regerados (não versionados): `dist/`, `android/app/src/main/assets/public/`,
`releases/ClickJogosReborn-0.1.0-win-x64.exe`, `releases/win-unpacked/`,
`releases/ClickJogosReborn-0.1.0-linux-x64.tar.gz`, `android/app/build/outputs/apk/debug/app-debug.apk`.

O espelho original (18.395 arquivos) não foi alterado em nenhum momento.

## 5. Funcionalidades testadas nesta sessão

| Suíte | Resultado |
| --- | --- |
| Unidade (`npm test`) | 35/35 |
| Interface no Edge, 1440 px e 390 px (`npm run test:ui`) | 22/22 |
| Shell Electron (`npm run test:electron`) | 140 cards, `errors: []` |
| Executável Windows empacotado (`releases/win-unpacked`) | 140 cards, `errors: []` |
| Pacote local HTML5 (`npm run test:local`) | 7/7 |
| Pacote Flash via Ruffle (`npm run test:local:flash`) | 8/8 |
| Árvore do APK servida por HTTP (`node tests/ui/packaged-assets.mjs`) | 7/7 |
| Ficha com fonte 404 / bloqueada / sadia | 3/3 (aviso e linha corretos) |

## 6. Problemas pendentes (reais)

- **APK em Android**: resolvido depois da sessão — o usuário instalou e abriu o APK no próprio
  celular e confirmou que funciona. Esta máquina não tem acesso ao aparelho, então o registro
  vem da confirmação dele.
- **AppImage** não é gerado no Windows (`EPERM` de symlink). Precisa de uma máquina Linux.
- **Pacote Linux não executado**: sem Linux disponível. O tar.gz agora sai com permissões POSIX
  corretas (executável 0755 e `chrome-sandbox` setuid 4755), que o empacotador no Windows perdia.
- **Nenhum jogo do catálogo roda offline**: o espelho não trouxe nenhum `.swf`/`.unityweb`; as
  7.208 fichas são iframes de portais externos. O caminho offline está implementado e testado
  com fixtures, mas depende de o usuário baixar pacotes em `games/<categoria>/<slug>/`.
- **Yandex Games (5.769 fichas, ~80% do catálogo)**: na amostra, 30 devolveram 404 e 10 recusam
  iframe. Não é possível prometer que esses jogos abram.
- **Flash real não testado**: só um SWF sintético de 30 bytes. ActionScript 2/3, áudio, vídeo e
  mouse de jogos reais não foram exercitados.

## 7. Próxima tarefa

1. Rodar `node tools/check-sources.mjs --all --concurrency=8` numa janela com tempo, para
   substituir a amostra de 40 por cobertura total do mapa por jogo.
2. Testar o APK num aparelho Android real (`adb install` + abrir) — é a única lacuna de execução.
3. Gerar o AppImage em ambiente Linux com `npm run electron:build:linux`.
4. Quando o usuário tiver pacotes de jogos, colocá-los em `games/<categoria>/<slug>/` e rodar
   `npm run local-games` para que apareçam como “Disponível offline”.

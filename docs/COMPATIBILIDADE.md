# Compatibilidade e fontes de execução

## O que o espelho contém

| Formato | Quantidade | Situação |
| --- | --- | --- |
| HTML5 em iframe remoto | 7.208 | 100% do catálogo |
| Flash / SWF | 0 | Nenhum arquivo encontrado |
| Unity Web / WebGL local | 0 | Nenhum arquivo encontrado |
| Arquivo de jogo local | 0 | Nenhum arquivo encontrado |

O espelho é composto apenas por páginas renderizadas do site original. Cada ficha
traz um `urlsnippet` com o `<iframe>` que o site usava. É esse endereço que a
aplicação usa quando não existe pacote local.

## Distribuição por portal

| Portal | Jogos | Como o jogo é servido | Observação de compatibilidade |
| --- | ---: | --- | --- |
| Yandex Games | 5.769 | `yandex.com/games/app/<id>` | Serviço com SDK e validação de origem; a incorporação pode ser recusada fora do domínio do portal, e não há download legítimo do pacote. |
| Playgama | 792 | `playgama.com/export/game/<id>` | Exportação feita para incorporação; costuma funcionar em iframe. |
| GameMonetize | 284 | `html5.gamemonetize.co/<hash>/` | Exportação para terceiros; normalmente funciona. |
| InLogic | 207 | `html5.inlogic.sk/<jogo>?partner_id=…` | Exportação com `partner_id`; normalmente funciona. |
| GameDistribution | 95 | `html5.gamedistribution.com/<hash>/` | Depende do SDK do portal; alguns títulos exigem `gd_sdk_referrer_url`. |
| GameArter | 19 | `gamearter.com/game/<slug>/` | Incorporação pública. |
| Gamerina | 14 | `game.gamerina.eu/…` | Servidor direto de arquivos. |
| Digitap / RetroGames / outros | 28 | Servidores próprios e cassinos | Casos isolados; dois são jogos de apostas (não são jogos de navegador). |

Total: **7.208** fichas, **0** arquivos locais.

## O que a aplicação faz com isso

1. **Nunca abre o jogo sozinho.** A capa e o botão “Jogar” aparecem; o iframe só é
   criado depois do clique.
2. **Mostra o estado real.** O selo azul “Somente online” aparece na ficha, na barra
   do player e na busca quando o catálogo é filtrado por disponibilidade.
3. **Trata falha de verdade.** Se o iframe não responder em 25 s, a tela de
   carregamento dá lugar a um erro com: portal de origem, motivo provável (bloqueio de
   incorporação ou servidor fora do ar), botão “Tentar novamente”, “Abrir no navegador”
   e “Voltar à capa”. Nada de carregamento infinito.
4. **Sem conexão não mente.** Se o jogo é remoto e não há rede, o player mostra
   “Sem conexão com a internet” e explica que falta pacote local.

## O que ainda não pode ser declarado compatível

- **Execução offline de qualquer jogo:** impossível hoje; nenhum arquivo existe.
- **Flash:** o suporte está implementado (Ruffle sob demanda), mas **não foi possível
  testar com um SWF real**, porque o espelho não trouxe nenhum.
- **Yandex Games:** pode funcionar ou não, dependendo do título. A aplicação detecta a
  falha e informa; não afirmamos compatibilidade.
- **Android:** WebView do sistema é Chromium recente em aparelhos atuais, mas aparelhos
  antigos (Android 7–8) não foram testados.

## Como validar um jogo específico

1. Abra a ficha (`#/jogo/<categoria>/<slug>`).
2. Clique em “Jogar” e observe o painel de erro, se houver.
3. Para os que falham, prefira baixar o pacote e colocar em `games/` — a partir daí o
   jogo não depende mais do portal (ver [ADICIONAR-JOGOS.md](ADICIONAR-JOGOS.md)).

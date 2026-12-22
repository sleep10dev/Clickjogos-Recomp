# Relatório das fontes de execução

Gerado em 22/12/2026, 13:08:09 por `tools/check-sources.mjs`.

Cada ficha do catálogo aponta para o iframe do portal original. Este relatório mede o que
ainda responde e o que permite incorporação em outro domínio (`X-Frame-Options`/`frame-ancestors`).
É um retrato do momento: portais mudam sem aviso.

O mesmo dado alimenta a ficha do jogo: `app/public/data/sources-report.json` guarda um mapa
`games[id] = { state, status }` só com as fichas que falharam, e a ficha mostra o aviso
“A fonte original não respondeu na última verificação” junto da linha “Última verificação da fonte”.

| Portal | Jogos no catálogo | Amostra | Respondem e permitem iframe | Bloqueiam iframe | Sumiram (404) | Falha/rede |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| yandex | 5769 | 5769 | 0 | 1581 | 4187 | 1 |
| playgama | 792 | 792 | 148 | 0 | 644 | 0 |
| gamemonetize | 284 | 284 | 284 | 0 | 0 | 0 |
| inlogic | 207 | 207 | 203 | 0 | 0 | 4 |
| gamedistribution | 95 | 95 | 93 | 0 | 2 | 0 |
| external | 24 | 24 | 19 | 0 | 1 | 4 |
| gamearter | 19 | 19 | 19 | 0 | 0 | 0 |
| gamerina | 14 | 14 | 14 | 0 | 0 | 0 |
| digitap | 2 | 2 | 2 | 0 | 0 | 0 |
| retrogames | 2 | 2 | 2 | 0 | 0 | 0 |

## Detalhes por portal

### yandex

| Jogo | Estado | HTTP | Motivo |
| --- | --- | ---: | --- |
| "Black Stallion" Cabaret | gone | 404 | X-Frame-Options: sameorigin |
| 1+1 balls | blocked | 200 | X-Frame-Options: sameorigin |
| 10 Blocks | blocked | 200 | X-Frame-Options: sameorigin |
| 10 TEN | blocked | 200 | X-Frame-Options: sameorigin |
| 100 Balloons - Hidden Objects | gone | 404 | X-Frame-Options: sameorigin |
| 100 Balls | gone | 404 | X-Frame-Options: sameorigin |
| 100 Doors Challenge | blocked | 200 | X-Frame-Options: sameorigin |
| 100 Doors Escape Room | blocked | 200 | X-Frame-Options: sameorigin |

### playgama

| Jogo | Estado | HTTP | Motivo |
| --- | --- | ---: | --- |
| _I AM NOT A VIRUS | gone | 404 | frame-ancestors: * |
| 10 Nights at Freddy's | gone | 404 | frame-ancestors: * |
| 2048 Megacubes: A fun puzzle game | gone | 404 | frame-ancestors: * |
| 2048 Merger | gone | 404 | frame-ancestors: * |
| 2048 with Physics. Merge It | gone | 404 | frame-ancestors: * |
| 3D Fusion | gone | 404 | frame-ancestors: * |
| 5 Nights with BanBan | gone | 404 | frame-ancestors: * |
| A formidable sword! | gone | 404 | frame-ancestors: * |

### gamemonetize

Nenhuma falha na amostra.

### inlogic

| Jogo | Estado | HTTP | Motivo |
| --- | --- | ---: | --- |
| Black Thrones | error | 500 | — |
| Geometrical Dash | error | 500 | — |
| Santa’s Magic Christmas | error | 500 | — |
| Soldiers Fury | error | 500 | — |

### gamedistribution

| Jogo | Estado | HTTP | Motivo |
| --- | --- | ---: | --- |
| Fashion Nail Art | gone | 404 | — |
| Penalty Kick Target | gone | 404 | — |

### external

| Jogo | Estado | HTTP | Motivo |
| --- | --- | ---: | --- |
| Cubo Mágico 3D | unreachable | — | fetch failed |
| Friday Night Funkin | gone | 404 | — |
| OutRun | unreachable | — | fetch failed |
| Sonic 3 | unreachable | — | fetch failed |
| Tower Block  | unreachable | — | fetch failed |

### gamearter

Nenhuma falha na amostra.

### gamerina

Nenhuma falha na amostra.

### digitap

Nenhuma falha na amostra.

### retrogames

Nenhuma falha na amostra.

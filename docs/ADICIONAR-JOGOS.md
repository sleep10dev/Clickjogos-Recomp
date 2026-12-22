# Adicionar jogos ao Click Jogos Reborn

O catálogo tem 7.208 fichas, mas **nenhum arquivo de jogo** — o espelho só trouxe as
páginas. Quando os jogos forem baixados, eles entram na pasta `games/` e passam a
abrir offline automaticamente, sem editar código nem regenerar o catálogo.

## Convenção de pacote

```
games/
  jogos-3d/
    3d-fusion/
      index.html          ← entrada do jogo HTML5
      assets/...
      game.json           ← opcional
  jogos-classicos/
    pinball/
      pinball.swf         ← jogo Flash
```

Regras:

1. **`<categoria>/<slug>` deve ser igual ao identificador da ficha** (o mesmo caminho
   da URL original: `/jogos-3d/3d-fusion` → `games/jogos-3d/3d-fusion/`).
2. O arquivo de entrada pode ser `index.html`, qualquer `.html`, ou um `.swf`.
   Se houver mais de um HTML, o `index.html` ganha.
3. Preserve os arquivos originais: não renomeie, não “limpe” pastas, não converta
   formatos. Se precisar adaptar algo (ex.: corrigir caminho relativo), crie uma
   cópia e registre em `game.json → "adaptedFrom"`.
4. Pastas com nomes começando por `.` são ignoradas.

## `game.json` (opcional)

```json
{
  "title": "3D Fusion",
  "category": "jogos-3d",
  "description": "Descrição curta, se o jogo não existir no espelho.",
  "thumbnail": "cover.webp",
  "format": "html5",
  "entry": "index.html",
  "credits": "Autor / estúdio",
  "license": "Uso pessoal — verificar antes de redistribuir",
  "sourceUrl": "https://portal-original/jogo"
}
```

Todos os campos são opcionais. `title` só é obrigatório para jogos que **não** têm
ficha no catálogo (veja abaixo).

## Jogos que não existem no espelho

Se o pacote não corresponder a nenhuma ficha, ele ainda aparece no catálogo —
desde que o `game.json` informe `title`. A categoria vem de `category` (ou do nome
da pasta). A ficha mostra “Disponível offline” normalmente.

## Como o app descobre os pacotes

| Plataforma | Como funciona |
| --- | --- |
| Desktop (Electron) | O shell varre a pasta `games/` do usuário ao abrir. Basta soltar a pasta e recarregar (Ctrl+R). Menu **Arquivo → Abrir pasta de jogos**. |
| Navegador / Android | Rode `npm run local-games` para gerar `app/public/data/local-games.json` e depois `npm run build` (e `npm run android:sync`, no caso do Android). A pasta `games/` precisa ser copiada para dentro da build: `npm run assets -- --with-games`. |

## Flash (SWF)

O [Ruffle](https://ruffle.rs) já é dependência do projeto e entra na build por padrão
(`npm run assets` copia para `dist/vendor/ruffle/`; use `--no-ruffle` para omitir).
Para reinstalar ou atualizar:

```bash
npm install @ruffle-rs/ruffle
npm run build && npm run assets
```

O pacote traz `ruffle.js` e os `.wasm` com nome versionado — copie a pasta inteira. O player carrega o
Ruffle **somente** quando um pacote Flash é aberto, com rede desabilitada
(`allowNetworking: internal`) e scripts de ActionScript isolados
(`allowScriptAccess: false`).

O Ruffle não é compatibilidade universal: jogos com ActionScript 3 complexo, vídeo
ou 3D podem não rodar. A ficha informa “Flash (SWF)” e o player mostra o erro real em
vez de deixar uma tela preta.

## Verificação

Depois de adicionar pacotes:

```bash
npm run local-games   # lista e valida as pastas
npm test              # testes de unidade
npm run test:ui       # testes de interface
```

O scanner valida a convenção e avisa quando um pacote está no lugar errado.

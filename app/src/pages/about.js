/**
 * Sobre o projeto: origem do catálogo, direitos autorais e limites conhecidos.
 */

import { h, formatNumber, formatDate } from '../core/dom.js';
import { catalog } from '../core/catalog.js';
import { icon } from '../ui/icons.js';
import { PLATFORM_LABELS } from '../core/sources.js';

export async function renderAbout(root) {
  document.title = 'Sobre — Click Jogos Reborn';
  const { index } = await catalog.ready();
  const totals = index.totals;
  const categories = await catalog.loadCategories();
  const localGames = await catalog.loadLocalGames();
  const localCount = Object.keys(localGames || {}).length;

  const platformRows = Object.entries(PLATFORM_LABELS)
    .filter(([key]) => !['local', 'unknown', 'external'].includes(key))
    .map(([key, label]) => h('li', null, `${label}${totals ? '' : ''}`));

  root.replaceChildren(
    h('div.container', null, [
      h('h1.page-title', null, 'Sobre o Click Jogos Reborn'),

      h('div.collapse', { style: { marginBottom: '18px' } }, [
        h('div', { style: { padding: '4px 0' } }, [
          h('p', null,
            'O Click Jogos Reborn é um projeto de preservação digital: ele reconstrói a navegação clássica do Click Jogos em uma aplicação moderna, sem depender de anúncios, rastreadores ou do servidor original para funcionar.'),
          h('p', null,
            `O catálogo foi gerado automaticamente a partir de ${formatNumber(totals?.games || 0)} páginas do espelho e mantém nome, descrição, categoria, capa e fonte de execução exatamente como estavam registrados. Nenhum dado foi inventado; campos ausentes aparecem como ausentes.`),
          h('p', null, `Categorias recuperadas: ${formatNumber(categories.length)}. Pacotes locais disponíveis: ${formatNumber(localCount)}.`),
          h('p', null, `Catálogo gerado em ${formatDate(index?.generatedAt)}.`),
        ]),
      ]),

      h('h2.section__title', { style: { marginBottom: '10px' } }, [icon('shield', { size: 18, stroke: 2.4 }), 'Direitos autorais']),
      h('div.notice', null, [
        icon('info', { size: 18 }),
        h('div', null, [
          h('strong', null, 'Preservação não transfere direitos. '),
          'Os jogos, nomes, imagens e textos continuam pertencendo aos seus autores, estúdios e portais de origem. Este projeto é um arquivo pessoal de estudo e não deve ser redistribuído publicamente sem verificar as permissões de cada título.',
        ]),
      ]),

      h('h2.section__title', { style: { margin: '24px 0 10px' } }, [icon('gamepad', { size: 18, stroke: 2.4 }), 'De onde vêm os jogos']),
      h('div.collapse', null, [
        h('div', { style: { padding: '4px 0' } }, [
          h('p', null, 'Cada ficha registra o portal que hospeda o jogo. Hoje o catálogo usa, entre outros:'),
          h('ul', { style: { paddingLeft: '18px', listStyle: 'disc' } }, platformRows),
          h('p', { style: { marginTop: '10px' } },
            'Quando um jogo é baixado e colocado em games/<categoria>/<slug>/, ele passa a ser executado localmente e marcado como “Disponível offline”.'),
        ]),
      ]),

      sourceStats.total
        ? h('div', null, [
            h('h2.section__title', { style: { margin: '24px 0 10px' } }, [icon('reload', { size: 18, stroke: 2.4 }), 'Verificação das fontes']),
            h('div.collapse', null, [
              h('div', { style: { padding: '4px 0' } }, [
                h('p', null, `Em ${formatDate(catalog.sourcesGeneratedAt())} verificamos ${formatNumber(sourceStats.total)} endereços de execução diretamente no portal de origem:`),
                h('ul', { style: { paddingLeft: '18px', listStyle: 'disc', lineHeight: '1.8' } }, [
                  h('li', null, `${formatNumber(sourceStats.ok)} responderam e permitem incorporação`),
                  h('li', null, `${formatNumber(sourceStats.blocked)} recusam ser exibidos em iframe (X-Frame-Options)`),
                  h('li', null, `${formatNumber(sourceStats.gone)} devolveram 404 (o jogo saiu do portal)`),
                  h('li', null, `${formatNumber(sourceStats.failed)} falharam por rede ou tempo esgotado`),
                ]),
                h('p', { style: { marginTop: '10px' } },
                  'A ficha de cada jogo verificado mostra o resultado. É um retrato do momento: os portais mudam sem aviso.'),
              ]),
            ]),
          ])
        : null,

      h('h2.section__title', { style: { margin: '24px 0 10px' } }, [icon('warning', { size: 18, stroke: 2.4 }), 'Limites conhecidos']),
      h('div.collapse', null, [
        h('div', { style: { padding: '4px 0' } }, [
          h('ul', { style: { paddingLeft: '18px', listStyle: 'disc', lineHeight: '1.8' } }, [
            h('li', null, 'O espelho não continha arquivos de jogo: todos os títulos apontam para iframes dos portais originais e exigem internet até receberem pacote local.'),
            h('li', null, 'Portais como Yandex Games controlam a incorporação pelo domínio de origem; alguns títulos recusam abrir em iframe de terceiros.'),
            h('li', null, 'Jogos Flash só executam com o Ruffle presente em ./vendor/ruffle.'),
            h('li', null, 'O blog, as FAQ e as páginas institucionais do site original não fazem parte desta aplicação.'),
          ]),
        ]),
      ]),

      h('div', { style: { display: 'flex', gap: '10px', marginTop: '22px', flexWrap: 'wrap' } }, [
        h('a.btn.btn--ghost', { href: '#/config' }, [icon('settings', { size: 17 }), 'Configurações']),
        h('a.btn.btn--ghost', { href: '#/' }, 'Voltar ao catálogo'),
      ]),
    ]),
  );
}

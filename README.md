# 🎮 Click Jogos Reborn

A experiência clássica do Click Jogos, reconstruída para uma nova geração.

O Click Jogos Reborn é um projeto independente de reconstrução e preservação digital da experiência clássica do Click Jogos. Seu objetivo é trazer de volta a organização, a identidade e a facilidade de navegação de um dos portais de jogos mais conhecidos da internet, utilizando tecnologias modernas e oferecendo suporte a diferentes plataformas.

A aplicação transforma o espelho das páginas do site original em uma plataforma navegável, com catálogo estruturado, interface renovada e recursos que tornam a experiência mais prática, organizada e acessível.

Com mais de 7.200 jogos catalogados e 55 categorias, o projeto busca reunir uma grande variedade de títulos em um único ambiente, mantendo a essência dos antigos portais de jogos enquanto incorpora funcionalidades atuais.

# ✨ Principais recursos

O Click Jogos Reborn combina elementos clássicos com funcionalidades modernas para oferecer uma experiência completa de navegação.

Catálogo com mais de 7.200 jogos: uma extensa coleção de títulos organizados e identificados a partir do conteúdo disponível no espelho original.

55 categorias: jogos separados por diferentes gêneros e estilos, facilitando a descoberta de novos títulos.

Pesquisa inteligente: localização de jogos por nome ou descrição, incluindo buscas que desconsideram diferenças de acentuação.

Sistema de favoritos: possibilidade de salvar jogos preferidos e acessá-los posteriormente.

Histórico de jogos: registro dos títulos acessados recentemente.

Ordenação e paginação: organização do catálogo para facilitar a navegação mesmo com milhares de títulos.

Capas locais: milhares de imagens armazenadas junto à aplicação, permitindo visualizar o catálogo sem depender de servidores externos.

Tela cheia: experiência de jogo mais imersiva, com suporte ao modo de tela cheia e modo teatro.

Carregamento sob demanda: os jogadores externos são carregados somente quando necessário, evitando incorporar todos os conteúdos durante a abertura da aplicação.

Identificação de disponibilidade: diferenciação entre jogos que possuem arquivos locais e aqueles que dependem de plataformas externas.

Interface responsiva: adaptação a diferentes tamanhos de tela e dispositivos.

# 🌐 Experiência offline

Um dos principais objetivos do projeto é oferecer uma experiência que não dependa constantemente de uma conexão com a internet.

A interface, o catálogo, as categorias, as capas, a pesquisa, os favoritos e o histórico funcionam localmente.

A aplicação também possui suporte a armazenamento em cache e tecnologias de funcionamento offline, permitindo acessar seus principais recursos mesmo sem conexão.

Entretanto, existe uma limitação importante no conteúdo atual: o espelho original disponibilizou as páginas e informações dos jogos, mas não trouxe os arquivos executáveis dos títulos.

Por esse motivo, os jogos que ainda não possuem pacotes locais dependem de suas respectivas plataformas de origem e precisam de conexão com a internet.

O projeto possui uma estrutura preparada para receber jogos locais, incluindo títulos HTML5 e jogos Flash compatíveis com o emulador Ruffle.

# 🖥️ Compatibilidade multiplataforma

O Click Jogos Reborn foi desenvolvido pensando na possibilidade de utilizar a plataforma em diferentes dispositivos e sistemas operacionais.

Navegador

Acesso por navegadores modernos.

Interface responsiva.

Recursos de navegação e catálogo disponíveis localmente.

Suporte a funcionamento offline da interface.

Windows

Aplicação independente para desktop.

Interface integrada em uma janela própria.

Armazenamento local dos dados e pacotes de jogos.

Distribuição em formato de instalador.

Linux

Versão desktop baseada em Electron.

Pacote portátil para sistemas Linux compatíveis.

Estrutura preparada para distribuição em diferentes formatos.

Android

Aplicação desenvolvida com suporte ao ecossistema Android.

Distribuição em formato APK.

Interface adaptada para dispositivos móveis.

Recursos locais integrados ao aplicativo.

# 🎨 Interface e identidade visual

A proposta visual procura equilibrar nostalgia e modernidade.

A navegação mantém a essência dos antigos portais de jogos, mas apresenta uma estrutura mais organizada, com páginas dedicadas, categorias, capas, informações individuais e ferramentas de pesquisa.

A interface foi projetada para facilitar o acesso ao catálogo, reduzir etapas desnecessárias e proporcionar uma experiência consistente entre as diferentes plataformas.

# 🕹️ Compatibilidade com jogos

A plataforma possui uma estrutura de carregamento capaz de identificar diferentes fontes de jogos.

Entre as tecnologias e plataformas encontradas no catálogo estão:

Yandex Games.

Playgama.

GameMonetize.

InLogic.

GameDistribution.

Jogos HTML5.

Jogos Flash, por meio do Ruffle.

A compatibilidade depende das características de cada título e das permissões oferecidas por sua plataforma de origem.

Alguns portais podem impedir a incorporação de seus jogos em aplicações externas. Nesses casos, a plataforma identifica a limitação e oferece a possibilidade de abrir o jogo diretamente no navegador.

# 📊 Estado atual do projeto

O projeto já possui sua estrutura principal implementada e passou por testes de funcionamento.

Componente

Situação

Catálogo de jogos

Implementado

7.208 títulos catalogados

Disponível

55 categorias

Implementadas

Capas locais

Disponíveis

Sistema de pesquisa

Implementado

Favoritos e histórico

Implementados

Tela cheia

Implementada

Carregamento sob demanda

Implementado

Interface offline

Implementada

Suporte ao Ruffle

Integrado

Versão Windows

Construída e testada

Versão Linux

Construída e testada

Versão Android

APK gerado

Execução offline dos jogos

Depende de arquivos locais

Transparência sobre o conteúdo

Apesar de possuir mais de 7.200 jogos catalogados, o projeto ainda não dispõe dos arquivos locais desses títulos.

O catálogo representa os jogos identificados no espelho original, e não uma coleção de 7.208 jogos executáveis e disponíveis offline.

Essa distinção é importante para apresentar corretamente o estado atual do desenvolvimento e evitar expectativas incorretas.

# 🔧 Tecnologias utilizadas

O projeto utiliza tecnologias modernas para garantir compatibilidade, organização e possibilidade de expansão.

HTML5, CSS3 e JavaScript: estrutura e interface da aplicação.

Vite: ferramenta de desenvolvimento e compilação.

Electron: integração com Windows e Linux.

Capacitor: integração com Android.

Gradle: construção do aplicativo Android.

Ruffle: emulação de jogos Flash compatíveis.

Service Worker: suporte ao funcionamento offline e armazenamento em cache.

LocalStorage: persistência de favoritos e histórico.

A arquitetura modular permite evoluir os recursos da plataforma sem comprometer o espelho original.

# 🕹️ Controles na tela (Android)

Boa parte dos jogos do catálogo foi feita para teclado, e no celular não existe teclado físico. Por isso o app passou a oferecer controles na tela para esses jogos.

A classificação é gerada a partir do próprio catálogo (`tools/build-controls.mjs` → `data/controls.json`) e tem dois níveis de confiança:

Documentado: a ficha do jogo descreve as teclas (setas, WASD, barra de espaço, Shift, Ctrl, Enter). O pad usa exatamente essas teclas.

Sugerido: o jogo é de um gênero de movimento (corrida, tiro, ação, aventura) mas a ficha não descreve as teclas. O pad aparece mais discreto e pode ser desligado.

Layouts disponíveis:

D-pad + ação, para plataforma, corrida e ação em geral.

D-pad + duas ações, para jogos com correr, frear ou habilidade.

D-pad + três ações, para tiro com mira ou poder.

Dois D-pads, para dois jogadores no mesmo aparelho (setas de um lado, WASD do outro).

D-pad + confirmar, com Enter e Esc para menus e jogos de turno.

D-pad + atalhos, com números de 1 a 9.

Como as teclas chegam ao jogo: os jogos rodam em iframes de outros portais, então nenhum evento sintético do JavaScript alcança a página do jogo. No APK, o pad conversa com um plugin nativo (`GameKeys`) que entrega a tecla ao WebView via `dispatchKeyEvent` — o mesmo caminho de um teclado físico, que chega ao frame com foco. No navegador e no desktop, os controles só aparecem para pacotes locais (Flash/Ruffle ou HTML5 da própria pasta `games/`), então a experiência original não muda.

Cuidados implementados: cada botão tem ponteiro próprio (direção + ação juntas, e dois jogadores), todas as teclas são soltas ao perder o foco, trocar de aba ou esconder os controles, e a visibilidade escolhida por jogo fica salva no aparelho.

# 🔧 Outras melhorias do app Android

Botão "voltar" do sistema navega dentro do app (sai da tela cheia, fecha o menu, volta uma rota) antes de fechar.

Tela permanece ligada durante a partida (pode ser desligado nas configurações).

Controles na tela ligados/desligados nas configurações e por jogo, no botão "Controles" da barra do jogo.

Versão do app sincronizada com a versão do projeto (versionCode 2 / versionName 0.2.0).

# 🏗️ Preservação do conteúdo original

O projeto utiliza um espelho local das páginas do Click Jogos como fonte para reconstruir o catálogo.

As informações disponíveis são extraídas e organizadas em uma estrutura própria, preservando dados como títulos, descrições, categorias, classificações e endereços de origem.

O espelho original permanece intacto: a aplicação utiliza seu conteúdo como referência, sem modificar os arquivos originais.

# 🚀 Objetivos futuros

O desenvolvimento do Click Jogos Reborn busca ampliar gradualmente as possibilidades da plataforma.

Entre os objetivos estão:

Ampliar a disponibilidade de jogos com arquivos locais.

Expandir a compatibilidade com diferentes formatos de jogos.

Melhorar a experiência em dispositivos móveis.

Aprimorar a compatibilidade com diferentes distribuições Linux.

Continuar refinando a interface e a navegação.

Melhorar os mecanismos de armazenamento e gerenciamento de conteúdo.

Expandir os recursos de preservação digital.

# ⚖️ Direitos autorais e créditos

O Click Jogos Reborn é um projeto independente, sem fins comerciais, desenvolvido com finalidade de preservação digital e reconstrução da experiência de navegação.

O projeto não possui associação oficial, parceria ou vínculo comercial com o Click Jogos.

Todas as marcas, jogos, imagens, personagens e demais conteúdos pertencem aos seus respectivos autores, desenvolvedores, estúdios e proprietários.

A utilização, redistribuição ou publicação de conteúdos de terceiros deve respeitar os direitos autorais e as permissões de seus respectivos titulares.

Click Jogos Reborn — preservando a nostalgia, reconstruindo a experiência e preparando os jogos clássicos para o futuro.

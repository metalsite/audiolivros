# Audiolivros — catálogo completo gratuito

Aplicativo web/PWA em português para ouvir audiolivros gratuitos, pensado para celular.
Destino de publicação: **metalsite/audiolivros** (GitHub Pages) → https://metalsite.github.io/audiolivros/

## Layout v6 (refeito do zero, 25/12/2026)

Modelo: app de audiolivros de catálogo gigante gratuito, uso principal no
celular, descoberta por prateleiras + busca. Padrões internacionais do modelo
(sem copiar marca de ninguém): Audible (prateleiras horizontais, continuar
ouvindo, player), Spotify (dark, navegação inferior, mini-player) e
Libby/Apple Books (capas grandes, biblioteca limpa). Layout escolhido:
**híbrido app-first** — no celular, navegação inferior de 5 itens
(**Início · Buscar · Horror · Autores · Favoritos**); o **Início** abre com
números reais do catálogo e prateleiras horizontais de capas grandes
(Continuar ouvindo quando há progresso, Em português, Horror e terror
cósmico, Autores em destaque, Recentes), cada uma com "Ver tudo"; **Buscar**
concentra busca grande + escopo (português/todos/horror) + idioma/ordenação
+ grade de capas; **Horror** tem abertura própria em vermelho contido;
**Favoritos** reúne Continuar ouvindo + favoritos; detalhe é folha inferior
no celular e painel no desktop; player é mini-player fixo acima da navegação,
expansível para tela de reprodução (capa grande, progresso, velocidade,
sono e lista de capítulos). No desktop (≥1024px), barra lateral de navegação
+ conteúdo largo. Dados, funções e chaves de `localStorage`
(`audiolivros:favoritos`, `audiolivros:progresso`, `audiolivros:velocidade`)
foram preservados da v5 — progresso e favoritos de quem já usa continuam.

## Catálogo (dados reais)

- Fonte: API oficial do LibriVox — https://librivox.org/api/feed/audiobooks (docs: https://librivox.org/api/info)
- Coleta completa em **25/12/2026**: **22.599 audiolivros** em **49 idiomas**, incluindo **112 em português**
  (ex.: 16 de Machado de Assis, Camões, Padre Antônio Vieira, Euclides da Cunha).
- **Português ampliado em 26/12/2026 (auditoria de fontes livres, rodada
  126→300)**: +188 títulos em português fora do LibriVox em
  `data/portugues-extra.json` (capítulos embutidos, fonte/licença na ficha de
  cada livro; ids `ext-…`). Fontes resumidas: Leitura de Ouvido (podcast) 77,
  UTFPR Curitiba — Acervo Sonoro 45, Imprensa Nacional/INCM 9, Livros para
  Ouvir 9, AUDIOTECA BRASIL/PUC-Rio 8, Audiolivros - Clássicos 7, Contos
  Clássicos de Terror 6, Internet Archive (várias coleções/escolas/autores)
  18, Compartilhando Leitura 3, A Biblioteca Labiríntica 3 e IFSul, UNICAMP e
  Clássicos Da Humanidade 1 cada. **Total: 22.787 títulos, 300 em português**,
  horror 922 (61 em português), autores-pessoa 7.178 (108 com livro em
  português; Machado de Assis 39, Lovecraft 28 com 12 em português).
  Critérios, aceitos, recusados e oportunidade futura (IFC Fraiburgo
  CC BY-SA) em `AUDITORIA-PORTUGUES.md`; recoletar com
  `tools/collect_portugues_extra.py` + `tools/collect_autores.py`. Não existe
  narração pronta dos 22.599 em português — o ganho real e limpo é este.
- Índice enxuto em `data/catalog-0.json` … `data/catalog-11.json` + `data/meta.json`
  (total, contagens por idioma, data e fonte). Campos: `i`=id, `t`=título, `a`=autores,
  `l`=idioma, `d`=duração, `s`=segundos, `n`=capítulos, `c`=capa (thumbnail).
- Capítulos sob demanda pela API por id (`extended=1&coverart=1`). A API não envia
  cabeçalho CORS, então o detalhe usa **JSONP** (`format=jsonp&callback=...`, testado).
  O áudio tocado é sempre o `listen_url` oficial retornado pela API (MP3 no Archive.org);
  nenhum link é inventado ou montado por adivinhação.

## Funcionalidades

- Abertura no **Início** (prateleiras), com Em português (300) e todos os idiomas (22.787) a um toque.
- Prateleira **"Horror e terror cósmico" (922 títulos)**: gêneros oficiais do
  LibriVox *Horror & Supernatural Fiction* (530) + *Gothic Fiction* (87), unidos
  à obra de 45 autores internacionais de horror/terror cósmico/weird no catálogo
  (Lovecraft 16, Poe 51, Blackwood 30, Robert E. Howard 25, Stoker 15,
  Mary Shelley 17, Le Fanu 12, Machen 12, Chambers 11, M. R. James 11,
  Hodgson 7, Clark Ashton Smith 5, entre outros) e a obras específicas de
  horror de autores mais amplos (ex.: *Jekyll and Mr. Hyde*, *Dorian Gray*,
  *Turn of the Screw*) e o horror em português das fontes livres (+59 na
  rodada 300). Atalhos de autores em destaque dentro da prateleira.
  Em inglês são 756; em português, 61 (Lovecraft 12, Poe 10, Dickens 3,
  Eça de Queirós 2, Álvares de Azevedo 2, entre outros). Dados em
  `data/horror.json`, gerados por `tools/collect_horror.py`. Os atalhos de
  autores em destaque abrem a **página do autor** (ver seção Autores).
- **Seção "Autores"** (item próprio na navegação inferior do celular e na
  barra lateral do desktop): lista de autores individuais do catálogo com busca por nome (sem
  acento), filtro por letra inicial do nome como está no catálogo (A–Z e `#`
  para quem não começa com letra), ordenação por mais livros ou A–Z e filtros
  rápidos **Todos · Em português · Horror e terror cósmico · Mais livros**
  ("mais livros" = os **100 autores com mais livros** no catálogo). Cada linha
  mostra capa representativa ou inicial, nº de livros, idiomas principais e
  selos **Em português**/**Horror** com contagens; "Mostrar mais" de 60 em 60.
  Os dados vêm de `data/autores.json` com **carregamento preguiçoso** (só ao
  abrir a seção ou uma página de autor — não pesa a abertura) e entram no
  cache do service worker após o primeiro uso. A contagem de autores
  individuais aparece no título da seção (antes de carregar, o texto
  diz honestamente que está carregando).
  - **Página do autor**: tocar num autor abre a grade só com os livros dele.
    **Regra de coautoria**: o casamento é **exato** por nome separado por `;`
    no campo `a` — um livro em coautoria conta para cada autor, e substring
    nunca conta (ex.: buscar "Machado" na lista acha *Joaquim Maria Machado de
    Assis*, 39 livros; a grade dele é só dos 39). Busca e filtro de idioma
    funcionam dentro do autor; detalhe/player/favoritos/continuar intactos.
    Voltar restaura busca, filtro, letra, paginação e posição da lista.
    Endereço compartilhável: `#autor=Nome%20Do%20Autor` abre direto no autor
    (o hash limpa ao voltar/sair pela navegação). Se o catálogo completo ainda
    estiver carregando, a página avisa e a grade se completa quando ele chega.
    Os atalhos de autores da prateleira de horror abrem a página do autor
    (voltar retorna à prateleira, com os 922 intactos).
  - **Coletivos e não-pessoas**: os nomes coletivos do catálogo — *Various*,
    *Anonymous*, *Unknown* e afins — **não são pessoas**: aparecem na lista com
    rótulo honesto em português (**Coletâneas**, **Anônimos**, **Autor
    desconhecido**), selo "coletivo" e o nome original do catálogo. O mesmo
    vale para os outros não-pessoas marcados nos dados (`tp` em
    `data/autores.json`): **instituições** (ex.: National Geographic Society),
    **versões/traduções** (ex.: King James Version) e **dupla** (Jacob &
    Wilhelm Grimm), cada um com seu selo. Todos ficam fora da contagem de
    autores individuais (pessoas), dos filtros rápidos (Em português/Horror/
    Mais livros são só de pessoas, para as contagens baterem com o resumo) e
    da liderança da ordenação por nº de livros; aparecem em "Todos", na busca
    e no filtro de letra. A página deles mostra as obras assim catalogadas,
    com o aviso correspondente.
- Busca instantânea por título/autor em todo o catálogo (sem acento também funciona),
  filtro por idioma com contagens, ordenação (título, autor, recentes, duração)
  e "Mostrar mais" (60 por vez).
- Detalhe com descrição, capítulos com narrador e duração, links oficiais
  (ficha no LibriVox, ZIP do livro inteiro, RSS, texto original).
- Player fixo: play/pause, capítulo anterior/próximo, progresso clicável,
  velocidade 0,75×–2×, temporizador de sono, continuar de onde parou
  (localStorage por livro+capítulo+posição), favoritos e "Continuar ouvindo".
- PWA instalável: `manifest.webmanifest` + `sw.js` (cache do app e do catálogo;
  o áudio é streaming, não fica offline). Sem login, sem anúncios.

## Versão mobile (celular) e app Android

- **Carregamento em etapas**: o app busca primeiro `data/meta.json`,
  `data/horror.json` e `data/essencial.json` (união dos 112 em português do LibriVox com
  os 863 de horror do LibriVox, mesmos campos `i,t,a,l,d,s,n,c`) e já mostra
  o **Início** (prateleiras de português/horror) com as contagens reais (22.787 / 300 / 922; os 188 extras PT — incl. os 59 de horror em português — entram na etapa 1 junto, completando os 922). Os 12 chunks
  completos chegam em segundo plano com indicador visível
  ("Carregando catálogo completo… X/12") e são mesclados sem duplicar por
  id; busca/filtros antes de completar operam no subconjunto carregado (o
  status avisa) e são reaplicados ao completar. Se `essencial.json` falhar,
  o app cai para o carregamento completo anterior, sem quebrar.
- **Navegação**: no celular, barra inferior fixa de 5 itens (Início,
  Buscar, Horror, Autores, Favoritos; ícones SVG + rótulos, alvos ≥48px,
  `safe-area-inset-bottom`); Continuar ouvindo é prateleira no Início e
  seção em Favoritos. No desktop (≥1024px), barra lateral com os mesmos
  5 destinos e grade maior. Busca grande fixa ao rolar nas telas de lista;
  grade de capas em 2 colunas no celular (320–430px sem quebra horizontal).
- **Player**: no celular é um mini-player fixo acima da navegação (capa,
  título/capítulo, play/pause, próximo) que expande ao tocar (capa grande,
  progresso, velocidade, temporizador de sono, anterior/próximo grandes) e
  recolhe; no desktop mantém a barra completa. **Media Session API**
  (título do capítulo, autor, capa e handlers
  play/pause/previoustrack/nexttrack/seekto) para controles na tela de
  bloqueio/notificação, quando o navegador suporta. Detalhe do livro vira
  **bottom sheet** no celular (capítulos tocáveis ≥48px, foco preso no
  diálogo, ESC fecha).
- **PWA**: manifest completo (`name`, `short_name`, `display: standalone`,
  tema/fundo `#0b0d12`, `lang: pt-BR`, `start_url`/`scope`) com
  `icons/icon-192.png`, `icons/icon-512.png` e
  `icons/icon-maskable-512.png`, mantendo `icon.svg` como fallback.
  `orientation: "any"` de propósito: o layout é responsivo e travar em
  retrato atrapalharia tablet/desktop instalados e o uso deitado; no
  celular o uso natural continua em pé. Botão **"Instalar app"** aparece só
  quando o navegador dispara `beforeinstallprompt`; sem isso, fica uma
  instrução curta e discreta no rodapé (menu do navegador → Instalar /
  Adicionar à tela inicial).
- **Sem mistura de versões (bug corrigido)**: `index.html` referencia
  `app.js?v=9`, `styles.css?v=9` e `manifest.webmanifest?v=9`, e o service
  worker v9 (`audiolivros-v9`, precache inclui `data/portugues-extra.json?v=9`) usa **network-first com revalidação para HTML/JS/CSS e para os dados**
  (`data/*.json?v=9`, cache só como reserva offline, correspondência exata
  de URL, precache com `cache: "reload"`; ícones em stale-while-revalidate).
  Até a v8 os dados eram SWR sem versão na URL — risco latente que prendeu
  a versão só-português nos dados antigos após publicar os 300. Quem tinha o SW antigo
  (que servia HTML novo com JS velho — prateleira de horror sem contagem,
  filtro quebrado e status "undefined") cai na versão nova completa:
  um guard inline no `index.html` (que roda mesmo se o JS velho for
  servido — o cache antigo casa URLs ignorando o `?v=`, então versionar
  sozinho não bastava) força a checagem de atualização do SW sem cache
  HTTP (`updateViaCache: "none"` + `registration.update()`); o SW novo
  instala com `skipWaiting`, apaga os caches antigos, assume o controle
  (`clients.claim`) e a página recarrega uma única vez (com trava
  anti-loop), já servida por network-first na versão íntegra.
  Defesa extra no código: rótulo de status com fallback (nunca
  "undefined") e, se os ids de horror não carregarem, a prateleira mostra
  estado honesto de erro com botão "Tentar de novo" — nunca o catálogo
  inteiro disfarçado de horror. **Ao publicar versão nova, aumente o `?v=` no `index.html`, o `?v=` dos
  dados no `app.js`/precache e a `VERSAO` no `sw.js` juntos.**
- **App Android (APK)**: o mesmo app empacotado para Android fica em
  `~/workspace/your_files/audiolivros/Audiolivros.apk` (projeto em
  `~/workspace/audiolivros-android/`, versão **1.4** com o
  layout v6 + português ampliado (300); o botão de download do site aponta para `Audiolivros.apk` na
  raiz (download direto pelo Chrome) e fica oculto dentro do próprio app. As URLs com `?v=9` (assets e dados) funcionam dentro
  do WebView: tanto o `WebViewAssetLoader`
  (`https://appassets.androidplatform.net/assets/…`) quanto `file:///android_asset/…`
  resolvem o arquivo pelo caminho e ignoram a query string. O áudio é
  **streaming e exige internet** também no APK (capítulos e MP3 vêm do
  LibriVox/Archive.org); sem conexão, só a interface/catálogo embutidos
  abrem.

## Direitos (honesto)

As gravações do LibriVox são leituras de voluntários de obras em domínio público
nos Estados Unidos, com arquivos hospedados no Archive.org. A situação de direitos
pode variar em outros países, incluindo o Brasil (traduções e edições recentes,
por exemplo) — confira a ficha oficial de cada livro antes de reutilizar o conteúdo.
Este app não afirma que tudo é livre de direitos no Brasil.

## Atualizar o catálogo

```bash
python3 tools/collect_catalog.py
python3 tools/collect_horror.py
python3 tools/collect_autores.py
```

`tools/collect_autores.py` gera `data/autores.json` (autores individuais com
nº de livros incluindo coautorias, idiomas com contagens, nº em português,
nº de horror, capa representativa e marcação de não-pessoas no campo `tp`
(coletivo/dupla/instituicao/versao), mais os metadados de totais) a partir do índice
local — rode depois de atualizar o catálogo/horror.

Coleta todas as páginas da API (`limit=500`, pausa de ~3s entre páginas, com retry),
deduplica por id e regrava `data/catalog-*.json` + `data/meta.json`.
Depois de atualizar, aumente a versão em `sw.js` (`VERSAO`) para o cache renovar.

## Publicar no GitHub Pages

1. Conta **metalsite**, repositório **audiolivros** (público).
2. Enviar todos os arquivos deste diretório para a raiz da branch `main`
   (incluindo `.nojekyll`, `data/` e `tools/`). Os arquivos de código/dados
   são texto UTF-8, **mas os ícones `icons/*.png` são binários**: o snapshot
   do conector do GitHub só aceita texto UTF-8, então os PNGs precisam de
   **upload pelo navegador** (GitHub → Add file → Upload files, na pasta
   `icons/`). Sem os PNGs o app funciona normalmente com o `icon.svg`, mas
   a instalação como PWA pode ficar limitada (alguns navegadores exigem
   ícone PNG de 192px/512px para oferecer "Instalar app").
3. Settings → Pages → Source: `main` / `/ (root)`, HTTPS ligado.
4. Verificar ao vivo https://metalsite.github.io/audiolivros/ : contagem total,
   filtro "Em português", busca, abertura de um livro e reprodução de um capítulo
   no celular.

## Limitações conhecidas

- 601 livros sem capa no índice (o app mostra capa substituta com inicial e título),
  27 sem autor e 597 sem duração na API — exibidos com aviso honesto, sem inventar dados.
- Qualidade de narração varia (voluntários). O Archive.org pode demorar alguns
  segundos para começar o áudio.
- Sem internet, só o app e o catálogo abrem; ouvir exige conexão (streaming).
- Favoritos e progresso ficam no aparelho (localStorage), sem sincronização.

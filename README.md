# Audiolivros — catálogo completo gratuito

Aplicativo web/PWA em português para ouvir audiolivros gratuitos, pensado para celular.
Destino de publicação: **metalsite/audiolivros** (GitHub Pages) → https://metalsite.github.io/audiolivros/

## Catálogo (dados reais)

- Fonte: API oficial do LibriVox — https://librivox.org/api/feed/audiobooks (docs: https://librivox.org/api/info)
- Coleta completa em **25/12/2026**: **22.599 audiolivros** em **49 idiomas**, incluindo **112 em português**
  (ex.: 16 de Machado de Assis, Camões, Padre Antônio Vieira, Euclides da Cunha).
- Índice enxuto em `data/catalog-0.json` … `data/catalog-11.json` + `data/meta.json`
  (total, contagens por idioma, data e fonte). Campos: `i`=id, `t`=título, `a`=autores,
  `l`=idioma, `d`=duração, `s`=segundos, `n`=capítulos, `c`=capa (thumbnail).
- Capítulos sob demanda pela API por id (`extended=1&coverart=1`). A API não envia
  cabeçalho CORS, então o detalhe usa **JSONP** (`format=jsonp&callback=...`, testado).
  O áudio tocado é sempre o `listen_url` oficial retornado pela API (MP3 no Archive.org);
  nenhum link é inventado ou montado por adivinhação.

## Funcionalidades

- Abertura em "Em português" (112) com acesso a todos os idiomas (22.599).
- Prateleira **"Horror e terror cósmico" (863 títulos)**: gêneros oficiais do
  LibriVox *Horror & Supernatural Fiction* (530) + *Gothic Fiction* (87), unidos
  à obra de 45 autores internacionais de horror/terror cósmico/weird no catálogo
  (Lovecraft 16, Poe 51, Blackwood 30, Robert E. Howard 25, Stoker 15,
  Mary Shelley 17, Le Fanu 12, Machen 12, Chambers 11, M. R. James 11,
  Hodgson 7, Clark Ashton Smith 5, entre outros) e a obras específicas de
  horror de autores mais amplos (ex.: *Jekyll and Mr. Hyde*, *Dorian Gray*,
  *Turn of the Screw*). Atalhos de autores em destaque dentro da prateleira.
  Quase tudo em inglês (756); em português são 2 (*Noite na Taverna*, de
  Álvares de Azevedo, e *O Defunto*, de Eça de Queirós). Dados em
  `data/horror.json`, gerados por `tools/collect_horror.py`. Os atalhos de
  autores em destaque abrem a **página do autor** (ver seção Autores).
- **Seção "Autores"** (chip no desktop e 6º item da navegação inferior no
  celular): lista de autores individuais do catálogo com busca por nome (sem
  acento), filtro por letra inicial do nome como está no catálogo (A–Z e `#`
  para quem não começa com letra), ordenação por mais livros ou A–Z e filtros
  rápidos **Todos · Em português · Horror e terror cósmico · Mais livros**
  ("mais livros" = os **100 autores com mais livros** no catálogo). Cada linha
  mostra capa representativa ou inicial, nº de livros, idiomas principais e
  selos **Em português**/**Horror** com contagens; "Mostrar mais" de 60 em 60.
  Os dados vêm de `data/autores.json` com **carregamento preguiçoso** (só ao
  abrir a seção ou uma página de autor — não pesa a abertura) e entram no
  cache do service worker após o primeiro uso. A contagem de autores
  individuais aparece no título da seção e no chip (antes de carregar, o texto
  diz honestamente que está carregando).
  - **Página do autor**: tocar num autor abre a grade só com os livros dele.
    **Regra de coautoria**: o casamento é **exato** por nome separado por `;`
    no campo `a` — um livro em coautoria conta para cada autor, e substring
    nunca conta (ex.: buscar "Machado" na lista acha *Joaquim Maria Machado de
    Assis*, 16 livros; a grade dele é só dos 16). Busca e filtro de idioma
    funcionam dentro do autor; detalhe/player/favoritos/continuar intactos.
    Voltar restaura busca, filtro, letra, paginação e posição da lista.
    Endereço compartilhável: `#autor=Nome%20Do%20Autor` abre direto no autor
    (o hash limpa ao voltar/sair pela navegação). Se o catálogo completo ainda
    estiver carregando, a página avisa e a grade se completa quando ele chega.
    Os atalhos de autores da prateleira de horror abrem a página do autor
    (voltar retorna à prateleira, com os 863 intactos).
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
  `data/horror.json` e `data/essencial.json` (união dos 112 em português com
  os 863 de horror, mesmos campos `i,t,a,l,d,s,n,c`) e já mostra
  "Em português" com as contagens reais (22.599 / 112 / 863). Os 12 chunks
  completos chegam em segundo plano com indicador visível
  ("Carregando catálogo completo… X/12") e são mesclados sem duplicar por
  id; busca/filtros antes de completar operam no subconjunto carregado (o
  status avisa) e são reaplicados ao completar. Se `essencial.json` falhar,
  o app cai para o carregamento completo anterior, sem quebrar.
- **Navegação inferior fixa só no celular (≤720px)**: Português, Horror,
  Todos, Autores, Retomar (= Continuar ouvindo, rótulo encurtado para caber
  com 6 itens em 320–430px; o nome acessível continua "Continuar ouvindo") e
  Favoritos (ícones SVG + rótulos, alvos ≥48px,
  `safe-area-inset-bottom`), sincronizada com os chips do desktop (ocultos
  no celular; os atalhos de autores do horror continuam visíveis na
  prateleira). Cabeçalho compacto, busca fixa ao rolar, grade de cards em
  2 colunas (390px e 320px sem quebra horizontal).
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
  tema/fundo `#14100c`, `lang: pt-BR`, `start_url`/`scope`) com
  `icons/icon-192.png`, `icons/icon-512.png` e
  `icons/icon-maskable-512.png`, mantendo `icon.svg` como fallback.
  `orientation: "any"` de propósito: o layout é responsivo e travar em
  retrato atrapalharia tablet/desktop instalados e o uso deitado; no
  celular o uso natural continua em pé. Botão **"Instalar app"** aparece só
  quando o navegador dispara `beforeinstallprompt`; sem isso, fica uma
  instrução curta e discreta no rodapé (menu do navegador → Instalar /
  Adicionar à tela inicial).
- **Sem mistura de versões (bug corrigido)**: `index.html` referencia
  `app.js?v=4`, `styles.css?v=4` e `manifest.webmanifest?v=4`, e o service
  worker v4 (`audiolivros-v4`) usa **network-first para HTML/JS/CSS**
  (cache só como reserva offline, com correspondência exata de URL) e
  stale-while-revalidate para os dados do catálogo. Quem tinha o SW antigo
  (que servia HTML novo com JS velho — prateleira de horror sem contagem,
  filtro quebrado e status "undefined") cai na versão nova completa:
  um guard inline no `index.html` (que roda mesmo se o JS velho for
  servido — o cache antigo casa URLs ignorando o `?v=`, então versionar
  sozinho não bastava) força a checagem de atualização do SW sem cache
  HTTP (`updateViaCache: "none"` + `registration.update()`); o SW v4
  instala com `skipWaiting`, apaga os caches antigos, assume o controle
  (`clients.claim`) e a página recarrega uma única vez (com trava
  anti-loop), já servida por network-first na versão íntegra.
  Defesa extra no código: rótulo de status com fallback (nunca
  "undefined") e, se os ids de horror não carregarem, a prateleira mostra
  estado honesto de erro com botão "Tentar de novo" — nunca o catálogo
  inteiro disfarçado de horror. **Ao publicar versão nova, aumente o `?v=`
  no `index.html` e a `VERSAO` no `sw.js` juntos.**
- **App Android (APK)**: o mesmo app empacotado para Android fica em
  `~/workspace/your_files/audiolivros/Audiolivros.apk` (projeto em
  `~/workspace/audiolivros-android/`). As URLs com `?v=4` funcionam dentro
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

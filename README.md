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

## Direitos (honesto)

As gravações do LibriVox são leituras de voluntários de obras em domínio público
nos Estados Unidos, com arquivos hospedados no Archive.org. A situação de direitos
pode variar em outros países, incluindo o Brasil (traduções e edições recentes,
por exemplo) — confira a ficha oficial de cada livro antes de reutilizar o conteúdo.
Este app não afirma que tudo é livre de direitos no Brasil.

## Atualizar o catálogo

```bash
python3 tools/collect_catalog.py
```

Coleta todas as páginas da API (`limit=500`, pausa de ~3s entre páginas, com retry),
deduplica por id e regrava `data/catalog-*.json` + `data/meta.json`.
Depois de atualizar, aumente a versão em `sw.js` (`VERSAO`) para o cache renovar.

## Publicar no GitHub Pages

1. Conta **metalsite**, repositório **audiolivros** (público).
2. Enviar todos os arquivos deste diretório para a raiz da branch `main`
   (incluindo `.nojekyll`, `data/` e `tools/`). Todos são texto UTF-8.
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

# Auditoria de fontes em português — 26/12/2026

Pergunta de origem: dá para ter 22.599 audiolivros em português (o total do
catálogo LibriVox em 49 idiomas)? Resposta honesta: **não existe** essa
narração pronta. O LibriVox tem 112 títulos em português. Esta auditoria
procurou outras fontes legítimas e integrou o que passou no critério.

**Resultado: 112 → 126 títulos em português** (+14: 12 obras novas + 2 versões
com narrador diferente de obras já no LibriVox). Total geral: 22.599 → **22.613**.
Horror segue 863. Autores-pessoa: 7.144 → 7.150; autores com livro em
português (pessoas): 47 → 54.

## Critério de aceite

Áudio integral em português · MP3 público sem login/pagamento · capítulos
identificáveis · direito claro (licença CC/PD declarada, ou editora pública
com distribuição gratuita declarada, ou autor morto até 1955 + gravação
declarada livre) · sem pirata, TTS/voz sintética, podcast, música ou leitura
parcial. Upload avulso sem licença/origem confiável = recusado. Dedupe contra
os 112 do LibriVox (versões/narradores diferentes entram rotulados pela fonte).

## Aceitos (14) — `data/portugues-extra.json`, gerado por `tools/collect_portugues_extra.py`

### Imprensa Nacional (INCM, Portugal) — 9
Coleção oficial de 13 audiolivros com distribuição gratuita declarada pela
editora pública: https://imprensanacional.pt/digitais/audiolivros/ e
https://incm.pt/site/audiolivro-amor-perdicao-camilo-castelo-branco/
Sem licença CC da gravação — uso por streaming com crédito à INCM e link da
ficha oficial em cada livro.

| Título | Autor | Narrador | Duração |
|---|---|---|---|
| Vinte Horas de Liteira | Camilo Castelo Branco | Mia Tomé | 5:45:18 |
| Memórias Dum Doido | António Pedro Lopes de Mendonça | Maria João Pinho | 4:23:28 |
| As Pupilas do Senhor Reitor | Júlio Dinis | Bernardo Mendonça | 12:14:58 (3 partes) |
| Poesia Portuguesa de Francisco de Sá de Miranda | Francisco de Sá de Miranda | Filipa Leal | 3:37:37 |
| Cânticos do Realismo. O Livro de Cesário Verde | Cesário Verde | Rita Durão | 2:29:49 |
| Clepsidra | Camilo Pessanha | Pedro Lamares | 0:48:05 |
| Mensagem | Fernando Pessoa | Luísa Fidalgo | 0:33:31 |
| Amor de Perdição *(versão INCM; já havia no LibriVox)* | Camilo Castelo Branco | António Fonseca | 5:11:23 |
| O Mandarim *(versão INCM; já havia no LibriVox)* | José Maria de Eça de Queirós | Liliana Leite | 4:24:53 |

MP3 oficiais em `files.incm.pt` (7 títulos); Amor de Perdição e O Mandarim
via espelho no Internet Archive (metadados com publisher/source oficiais, sem
`licenseurl` — ressalva registrada). Todos os MP3 verificados com HEAD 200
`audio/*` na coleta.

### Internet Archive com licença CC — 5
| Título | Autor | Licença | Ficha |
|---|---|---|---|
| Prosódia Musical, Jogos Etc (39 faixas) | Henrique Iwao | CC BY-NC-SA 4.0 | https://archive.org/details/audiolivro_prosodia_musical |
| As 24 Horas de Anna Beatriz | Maxwell dos Santos (narr. Therla Duarte) | CC BY-NC-ND 4.0 | https://archive.org/details/as24horasdeannabeatrizaudiolivro |
| Escrevinhando 5 (2018/2019) | Centro Escolar de Santiago e APEE Santiago | CC BY-NC-SA 4.0 | https://archive.org/details/escrevinhando5 |
| Escrevinhando 6 (2019/2020) | idem | CC BY-NC 4.0 | https://archive.org/details/escrevinhando-6 |
| Escrevinhando 9 (2022/2023) | idem | CC BY-NC-ND 4.0 | https://archive.org/details/escrevinhando-9 |

## Recusados (motivos)

- **Imprensa Nacional, restantes da coleção de 13:** 3 já nos 112 do LibriVox
  (entraram 2 como versão INCM; o terceiro segue só LibriVox), *Húmus* e
  *História de Menina e Moça* só via Spotify, *Obras Poéticas* da Marquesa de
  Alorna só em M4A/403 (sem MP3), *Mensaige* em mirandês (não é português).
- **Internet Archive em massa:** Realidade Cristã (1.788 itens, voz edge-tts,
  sem licença) e Estante Aberta (48, "voz sintética/narração por IA" apesar do
  CC BY) — TTS recusado; pirataria comercial (Harry Potter 1–7, Hobbit,
  Witcher etc.); PD-mark inválido/upload avulso (Anna Karenina rip de YouTube,
  Schopenhauer, Diário de um Louco sem MP3); sem licença (Linhas Entre Nós,
  Editora Reformatório, Lentes Coloridas); parcial (*O Homem Invisível* só
  cap. 1). Consultas: `language:por AND mediatype:audio` fora do LibriVox
  ≈ 50 mil itens, triados por coleção/assunto/autor — o grosso é podcast,
  música e upload sem direito claro.
- **Condicionais CC** (narrador humano não declarado em itens 2024–2026, risco
  TTS não afastado): *Os Três Caminhos do Peregrino*, *A Viagem Permanente*,
  *Revelando o Passado*, *Culinária Migrante*, *Poéticas* — reavaliáveis com
  confirmação do narrador.
- **Project Gutenberg audio:** português só texto; áudio é LibriVox ou inglês.
- **Loyal Books (77 PT):** subconjunto do LibriVox.
- **Domínio Público/MEC Livros e BNDigital:** texto/fac-símile/login; sem
  audiolivro integral livre.
- **RTP e Rádio MEC/EBC:** sem leitura integral licenciada em MP3 público.
- **Fundação Dorina/IBC/Sal & Luz/UnB:** acervo restrito a pessoas com
  deficiência visual + cadastro.
- **BiblioLED/BibliON:** empréstimo com login e prazo (inclui clássicos
  comerciais licenciados) — não é distribuição livre.
- **Audioteca Brasil (PUC-Rio):** feed público só com *Dom Casmurro* caps.
  1–9 (incompleto e duplicado) + peças avulsas.
- **Wikimedia Commons/Adamastor/agregadores:** duplicado do LibriVox ou só texto.
- **Comerciais com seção grátis (Tocalivros/Ubook/Audible):** amostra/assinatura.

## Oportunidade futura (não coletada)

**Projeto Audiolivro do IFC Fraiburgo** (https://audiolivro.fraiburgo.ifc.edu.br/):
extensão do Instituto Federal Catarinense, >150 áudios, licença **CC BY-SA**
declarada, obras de autores mortos antes de 1950 — a melhor licença
encontrada. Não entrou porque as URLs dos MP3 não puderam ser extraídas e
verificadas (HEAD 200) nesta auditoria (o site recusou as conexões de coleta).
Candidatos novos vs. 112: *Carta de Pero Vaz de Caminha*, *O Tesouro* e
*Cartas de Amor* (Eça), *O Guardador de Rebanhos* (Caeiro/Pessoa),
*Via Láctea* (Bilac), *Nova Califórnia* (Lima Barreto), *A Escrava* e *Gupeva*
(Maria Firmina dos Reis), entre outros. Evidência:
https://publicacoes.ifc.edu.br/index.php/fepexfraiburgo/article/view/2382

## Como recoletar

```
python3 tools/collect_portugues_extra.py   # regera data/portugues-extra.json (verifica HEAD de todos os MP3)
python3 tools/collect_autores.py           # regera data/autores.json incluindo os externos
```
Depois subir a versão em `sw.js`/`index.html` e republicar.

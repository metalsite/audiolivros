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

## Rodada 300 — 26/12/2026 (126 → 300 em português)

Pedido: aumentar o acervo em português para 300 títulos, só fontes
legítimas. Seis frentes em paralelo examinaram **3.471 itens** (IFC 45
grupos, Archive.org CC 1.578, Archive.org por autores 243, instituições BR
86, fontes PT/Wikimedia 754, podcasts/RSS 765) e aceitaram 375 candidatos
verificados (HEAD 200 `audio/*` em todos os capítulos). Curadoria integrou
**174** (reserva de 201 já verificados para rodadas futuras):

| Fonte | Novos | Direito |
|---|---:|---|
| Leitura de Ouvido (podcast, Daiana Pasquim) | 77 | obra em domínio público; sem CC da gravação — streaming com crédito; episódio inclui crítica literária ao final (registrado na ficha) |
| UTFPR Curitiba — Acervo Sonoro | 45 | download público declarado pela universidade, com atribuição; sem CC |
| Livros para Ouvir (PT-PT, PNL) | 9 | CC BY-NC-ND 4.0 declarada no feed |
| Audioteca Brasil PUC-Rio/LabMid | 8 | domínio público; streaming com crédito |
| Audiolivros-Clássicos (podcast) | 7 | domínio público; streaming com crédito |
| Contos Clássicos de Terror (podcast) | 6 | domínio público; streaming com crédito |
| Internet Archive CC (escolas/CDMAM/Jim Duran/autores) | 13 | CC BY/BY-NC/BY-ND/BY-NC-ND declarados |
| Compartilhando Leitura / Biblioteca Labiríntica | 6 | domínio público; streaming com crédito |
| IFSul / UNICAMP / Clássicos da Humanidade | 3 | CC BY-NC / CC BY-SA / domínio público |

**Resultado: português 126 → 300** (LibriVox 112 + extras 188), total geral
22.613 → **22.787**, horror 863 → **922** (horror em português: 2 → 61),
autores-pessoa 7.150 → **7.178** (108 com livro em português). Machado de
Assis: 39 em português. Lovecraft: 28 (16 em inglês + 12 em português).
LibriVox reconfirmado: segue 112 em português, nenhum novo.

### Recusados/pendentes desta rodada (motivos)
- **IFC Fraiburgo: 0 aceitos, 45 grupos pendentes.** Catálogo completo
  extraído via Wayback (735 faixas, CC BY-SA provado), mas o DNS de
  `fraiburgo.ifc.edu.br` está quebrado (SERVFAIL) e os downloads do Google
  Drive retornam 404 — nenhum stream verificável hoje. URLs prontas para
  re-verificação quando o DNS voltar.
- **TTS sem licença/declarado:** Audiobook Grátis (276 obras, voz Polly/F5
  não declarada), Estante Aberta, Realidade Cristã, CantoBooks, LoreAudio.
- **Tradução não creditada/autor recente:** *1984*, *O Diário de Anne
  Frank*, *Como Fazer Amigos e Influenciar Pessoas* (reserva, fora).
- **Sem narrador evidenciado (risco TTS):** *As Moedas do Vento*, *Música
  Toda* e os condicionais anteriores — seguem fora.
- **Wikimedia Spoken PT:** ~15–25 integrais identificados, HEAD 429 na
  coleta — revalidáveis em outra sessão, não integrados.
- **INCM:** sem títulos novos (mesmos 13; Alorna segue M4A/403).
- Restrito a deficiência visual/login/empréstimo, Spotify/YouTube sem MP3
  direto e pirataria: fora, como antes.

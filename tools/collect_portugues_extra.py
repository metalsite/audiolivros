#!/usr/bin/env python3
"""Gera data/portugues-extra.json — audiolivros em português de fontes livres
fora do LibriVox, auditados em 26/12/2026 (ver AUDITORIA-PORTUGUES.md).

Critério: áudio integral em PT, MP3 público sem login, direito claro
(distribuição gratuita declarada por editora pública ou licença CC declarada).
Itens do Internet Archive são recoletados da metadata API; itens da Imprensa
Nacional usam os MP3 oficiais de files.incm.pt. Todos os MP3 são verificados
com HEAD (200 + audio/*) antes de gravar. Uso: python3 tools/collect_portugues_extra.py
"""
import json, re, sys, unicodedata, urllib.request, urllib.parse
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "Audiolivros-audit/1.0 (+https://metalsite.github.io/audiolivros/)"}
LIC_INCM = ("Distribuição gratuita declarada pela Imprensa Nacional (editora pública INCM); "
            "texto em domínio público. Sem licença CC da gravação — ouvir por streaming com crédito à Imprensa Nacional.")
FONTE_INCM = "Imprensa Nacional (INCM)"
FICHA_INCM = "https://imprensanacional.pt/digitais/audiolivros/"

# Imprensa Nacional — MP3 oficiais (files.incm.pt), duração conferida na auditoria
INCM = [
    ("ext-incm-vinte-horas-de-liteira", "Vinte Horas de Liteira", "Camilo Castelo Branco", "Mia Tomé",
     [("Vinte Horas de Liteira (integral)", "https://files.incm.pt/imprensanacional/audiolivros/vinte_horas_de_liteira.mp3", 20718)], ""),
    ("ext-incm-memorias-dum-doido", "Memórias Dum Doido", "António Pedro Lopes de Mendonça", "Maria João Pinho",
     [("Memórias Dum Doido (integral)", "https://files.incm.pt/imprensanacional/audiolivros/obra-memoria-de-um-doido.mp3", 15808)], ""),
    ("ext-incm-as-pupilas-do-senhor-reitor", "As Pupilas do Senhor Reitor", "Júlio Dinis", "Bernardo Mendonça",
     [("Parte I (Cap. 1 a Cap. 17)", "https://files.incm.pt/imprensanacional/audiolivros/as_pupilas_do_senhor_reitor-parte_1.mp3", 14560),
      ("Parte II (Cap. 18 a Cap. 31)", "https://files.incm.pt/imprensanacional/audiolivros/as_pupilas_do_senhor_reitor-parte_2.mp3", 14387),
      ("Parte III (Cap. 32 a Cap. 42)", "https://files.incm.pt/imprensanacional/audiolivros/as_pupilas_do_senhor_reitor-parte_3.mp3", 15151)], ""),
    ("ext-incm-poesia-sa-de-miranda", "Poesia Portuguesa de Francisco de Sá de Miranda", "Francisco de Sá de Miranda", "Filipa Leal",
     [("Poesia Portuguesa de Francisco de Sá de Miranda (integral)", "https://files.incm.pt/imprensanacional/audiolivros/franscisco_sa_de_miranda.mp3", 13057)], ""),
    ("ext-incm-canticos-do-realismo-cesario-verde", "Cânticos do Realismo. O Livro de Cesário Verde", "Cesário Verde", "Rita Durão",
     [("Cânticos do Realismo. O Livro de Cesário Verde (integral)", "https://files.incm.pt/imprensanacional/audiolivros/canticos_do_realismo.mp3", 8989)], ""),
    ("ext-incm-clepsidra", "Clepsidra", "Camilo Pessanha", "Pedro Lamares",
     [("Clepsidra (integral)", "https://files.incm.pt/imprensanacional/audiolivros/clepsidra_pedro_lamares.mp3", 2885)],
     "https://archive.org/download/clepsidra_pedro_lamares/cover.jpg"),
    ("ext-incm-mensagem", "Mensagem", "Fernando Pessoa", "Luísa Fidalgo",
     [("Mensagem (integral)", "https://anchor.fm/s/83c3e924/podcast/play/47639741/https%3A%2F%2Fd3ctxlq1ktw2nl.cloudfront.net%2Fstaging%2F2022-1-14%2F1a21ae4d-d13a-508c-dbe4-68682c973b9d.mp3", 2011)],
     "https://archive.org/download/mensagemdefernandopessoaporluisafidalgo/audiolivros-mensagem-fernando-pessoa-fundo.jpg"),
]

# Internet Archive — recoletados da metadata API (identifier, id, título, autor, narrador, fonte, licença)
IA = [
    ("amor-de-perdicao-de-camilo-castelo-branco-por-antonio-fonseca", "ext-incm-amor-de-perdicao",
     "Amor de Perdição", "Camilo Castelo Branco", "António Fonseca", FONTE_INCM, LIC_INCM),
    ("o-mandarim-de-eca-de-queiros-por-liliana-leite", "ext-incm-o-mandarim",
     "O Mandarim", "José Maria de Eça de Queirós", "Liliana Leite", FONTE_INCM, LIC_INCM),
    ("audiolivro_prosodia_musical", "ext-ia-prosodia-musical",
     "Prosódia Musical, Jogos Etc", "Henrique Iwao", "Henrique Iwao (declamação do autor)",
     "Internet Archive (autor/UFMG)", "CC BY-NC-SA 4.0"),
    ("as24horasdeannabeatrizaudiolivro", "ext-ia-as-24-horas-de-anna-beatriz",
     "As 24 Horas de Anna Beatriz", "Maxwell dos Santos", "Therla Duarte",
     "Internet Archive (autor)", "CC BY-NC-ND 4.0"),
    ("escrevinhando5", "ext-ia-escrevinhando-5",
     "Escrevinhando 5 - Audiolivro (2018/2019)", "Centro Escolar de Santiago e APEE Santiago", "",
     "Internet Archive (escola)", "CC BY-NC-SA 4.0"),
    ("escrevinhando-6", "ext-ia-escrevinhando-6",
     "Escrevinhando 6 - Audiolivro (2019/2020)", "Centro Escolar de Santiago e APEE Santiago", "",
     "Internet Archive (escola)", "CC BY-NC 4.0"),
    ("escrevinhando-9", "ext-ia-escrevinhando-9",
     "Escrevinhando 9 - Audiolivro (2022/2023)", "Centro Escolar de Santiago e APEE Santiago", "",
     "Internet Archive (escola)", "CC BY-NC-ND 4.0"),
]

def hms(seg):
    seg = int(round(seg)); h, resto = divmod(seg, 3600); m, s = divmod(resto, 60)
    return f"{h}:{m:02d}:{s:02d}"

def buscar_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)

def verificar_mp3(url):
    req = urllib.request.Request(url, headers=UA, method="HEAD")
    with urllib.request.urlopen(req, timeout=60) as r:
        tipo = r.headers.get_content_type()
        assert r.status == 200 and tipo.startswith("audio/"), f"{url}: {r.status} {tipo}"

def livro(id_, titulo, autor, narrador, fonte, licenca, ficha, capa, capitulos, r):
    total = sum(c[2] for c in capitulos)
    return {"i": id_, "t": titulo, "a": autor, "l": "Portuguese", "d": hms(total),
            "s": int(round(total)), "n": len(capitulos), "c": capa or "", "r": r,
            "x": {"fonte": fonte, "licenca": licenca, "url_fonte": ficha, "narrador": narrador,
                  "descricao": "", "capitulos": [{"t": t, "u": u, "s": int(round(s))} for t, u, s in capitulos]}}

def main():
    livros, r = [], 100001
    for id_, titulo, autor, narrador, caps, capa in INCM:
        for _, url, _ in caps: verificar_mp3(url)
        livros.append(livro(id_, titulo, autor, narrador, FONTE_INCM, LIC_INCM, FICHA_INCM, capa, caps, r)); r += 1
        print("INCM ok:", titulo)
    for ident, id_, titulo, autor, narrador, fonte, licenca in IA:
        meta = buscar_json(f"https://archive.org/metadata/{ident}")
        caps = []
        for f in meta.get("files", []):
            nome = f.get("name", "")
            if nome.lower().endswith(".mp3") and f.get("format", "").upper().startswith(("VBR MP3", "128KBPS MP3", "64KBPS MP3", "MP3")):
                # evita duplicar o mesmo áudio em bitrates diferentes: fica o primeiro por faixa-base
                base = re.sub(r"(_64kb|_128kb)?\.mp3$", "", nome, flags=re.I)
                if any(c[0] == base for c in caps): continue
                bruto = str(f.get("length") or 0)
                dur = sum(float(p) * 60 ** i for i, p in enumerate(reversed(bruto.split(":")))) if ":" in bruto else float(bruto)
                caps.append((base, f"https://archive.org/download/{ident}/{urllib.parse.quote(nome)}", dur))
        caps.sort(key=lambda c: [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", c[0])])
        assert caps, f"sem MP3: {ident}"
        # título de capítulo legível; arquivo único vira "(integral)"
        caps = [(titulo + " (integral)" if len(caps) == 1 else re.sub(r"[_-]+", " ", c[0]).strip(), c[1], c[2]) for c in caps]
        for _, url, _ in caps: verificar_mp3(url)
        capa = next((f"https://archive.org/download/{ident}/{urllib.parse.quote(f['name'])}"
                     for f in meta.get("files", [])
                     if f.get("name", "").lower().endswith((".jpg", ".png"))
                     and f["name"] != "__ia_thumb.jpg"  # espectrograma do IA, não é capa
                     and ("cover" in f["name"].lower() or "capa" in f["name"].lower()
                          or f["name"].lower().endswith("_thumb.jpg"))), "")
        ficha = FICHA_INCM if fonte == FONTE_INCM else f"https://archive.org/details/{ident}"
        livros.append(livro(id_, titulo, autor, narrador, fonte, licenca, ficha, capa, caps, r)); r += 1
        print("IA ok:", titulo, len(caps), "capítulos")
    # Rodada 300 (26/12/2026): preserva os 174 títulos auditados das demais
    # fontes livres (UTFPR, Livros para Ouvir CC, podcasts de clássicos PD,
    # instituições) já integrados ao arquivo atual (r >= 100015). Eles foram
    # verificados (HEAD 200 audio/*) na coleta da rodada; ver AUDITORIA.
    destino_atual = RAIZ / "data" / "portugues-extra.json"
    if destino_atual.exists():
        atuais = json.loads(destino_atual.read_text(encoding="utf-8")).get("livros", [])
        ids = {l["i"] for l in livros}
        livros += [l for l in atuais if l.get("r", 0) >= 100015 and l["i"] not in ids]
    dados = {"meta": {"fonte": "Audiolivros em português de fontes livres fora do LibriVox (Imprensa Nacional/INCM, Internet Archive CC, UTFPR, Livros para Ouvir CC, podcasts de clássicos em domínio público e instituições — ver AUDITORIA-PORTUGUES.md)",
                      "atualizado_em": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                      "total": len(livros),
                      "campos": "i,t,a,l,d,s,n,c como no catálogo; r=ordem de incorporação; x=fonte/licença/narrador/capítulos embutidos"},
             "livros": livros}
    destino = RAIZ / "data" / "portugues-extra.json"
    destino.write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(livros)} títulos -> {destino} ({destino.stat().st_size} bytes)")

if __name__ == "__main__":
    sys.exit(main())

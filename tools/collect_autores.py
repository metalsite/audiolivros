#!/usr/bin/env python3
"""Gera data/autores.json: índice de autores para a seção Autores do app.

Fonte: só arquivos locais, sem rede — os chunks data/catalog-*.json
(listados em data/meta.json) e os ids da prateleira data/horror.json.

Regra de coautoria: o campo `a` do catálogo separa coautores por ";".
Autor individual = cada nome separado por ";" e aparado (strip), grafia
preservada exatamente como está no catálogo (inclusive espaços internos
duplos, ex.: "Robert  J. Braidwood" — assim o front casa o nome com o
campo `a` sem normalizar). Um livro com 3 autores conta 1 para cada um
dos 3; por isso a soma de livros por autor (23.914) é maior que o total
de livros (22.599): são 27 livros sem autor (campo `a` vazio, excluídos
do índice) + 1.342 coautorias além do primeiro autor.
22.599 - 27 + 1.342 = 23.914.

Formato de data/autores.json (enxuto, campos curtos):
  {"meta": {...}, "autores": [ {...}, ... ]}
  Cada autor:
    n  = nome (grafia do catálogo)
    q  = nº de livros, incluindo coautorias
    l  = idiomas com contagens, ex.: {"English": 128, "German": 28}
         (ordenado por contagem desc, depois nome)
    p  = nº de livros em português (omitido quando 0)
    h  = nº de livros na prateleira de horror (omitido quando 0)
    c  = capa representativa (URL thumbnail; omitida se nenhum livro
         do autor tem capa)
    ci = id do livro da capa representativa (omitido junto com `c`)
    tp = tipo, só quando NÃO é uma pessoa (omitido = pessoa):
         "coletivo"    Various/Anonymous/Unknown e grupos sem nome
                       próprio (ex.: The Gawain Poet, Lever Brothers)
         "versao"      versão/tradução bíblica (King James Version,
                       Reina-Valera, Almeida Version etc.)
         "instituicao" sociedade, comissão, órgão público, empresa,
                       jornal (National Geographic Society etc.)
         "dupla"       dois autores nomeados numa string só
                       (Jacob & Wilhelm Grimm)
  A lista `autores` vem ordenada por q desc, depois n asc (casefold).
  O front pode reordenar (A–Z, só PT, só horror) sem nova coleta;
  para filtrar os livros de um autor, separar o campo `a` de cada livro
  por ";" , aparar e comparar com `n` (igualdade exata).

Capa representativa: entre os livros do autor COM capa, prefere
(1) idioma principal do autor (o de maior contagem em `l`),
(2) autoria única (campo `a` igual ao nome, sem coautores),
(3) maior duração (`s`), desempate pelo menor id.
Ex.: Dickens -> "Dombey and Son (version 2)" (English, autoria única,
44h35), não a tradução holandesa mais longa.

Uso (a partir da raiz do publish; também funciona de qualquer pasta):
    python3 tools/collect_autores.py
Depois de rodar: subir a versão em sw.js e republicar (frente do front).
Valida as contas internas e sai com erro (exit 1) se algo não fechar.
"""
import json
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")

# --- classificação honesta de quem não é uma pessoa ---------------------
# Genéricos do LibriVox para autoria múltipla/desconhecida.
COLETIVOS = {"Various", "Anonymous", "Unknown"}
# Nomes explícitos que os padrões abaixo não pegam (ou pegariam errado).
EXPLICITOS = {
    "Jacob & Wilhelm Grimm": "dupla",
    "The Gawain Poet": "coletivo",        # autor desconhecido, nome convencional
    "The Three Initiates": "coletivo",    # pseudônimo coletivo
    "Benedictine Sisters of Perpetual Adoration": "coletivo",
    "The Sisters of Notre Dame": "coletivo",
    "Lever Brothers": "coletivo",
    "The New York Times": "instituicao",
    "Evangelical Lutheran Church in America": "instituicao",
    "American Bible Union": "instituicao",  # sociedade, não versão bíblica
    "Reina-Valera": "versao",               # tradução bíblica espanhola
    "Nestle 1904": "versao",                # texto grego do NT (Nestlé)
    "Stephanos 1550": "versao",             # Textus Receptus (Stephanus)
    "Centro Escolar de Santiago e APEE Santiago": "instituicao",  # escola (Escrevinhando)
    # Rodada 300 (26/12/2026): coletivos/instituições das fontes livres PT.
    "Mil e Uma Noites": "coletivo",
    "Tradição oral dessana e tukano": "coletivo",
    "CDMAM (Centro de Documentação e Memória da Amazônia)": "instituicao",
    "Associação de Pais e Encarregados de Educação de Santiago": "instituicao",
    "Alunos da turma do 8.º C do AELdF, Cantanhede": "coletivo",
    "Alunos de Educação Especial do Agrupamento de Escolas Gândara Mar - Tocha": "coletivo",
    "Biblioteca Escolar JGB Tocha (alunos de Educação Especial do Agrupamento de Escolas Gândara Mar - Tocha)": "instituicao",
}
# Instituições: cuidado para não marcar pessoas — "Service" (singular)
# fica fora por causa de Robert W. Service; "Church"/"Post" são sobrenomes.
RE_INSTITUICAO = re.compile(
    r"^(United States|U\. S\.|US )"
    r"|\b(Society|Commission|Committee|Department|Task Force|Bureau|"
    r"Institute|Association|Agency|Administration|Government|Company|"
    r"Railway|Herald|Council|Board|Congress|Senate|Services|Parliament)\b")
# Versões/traduções bíblicas: nenhum nome de pessoa do catálogo contém
# "Bible", "Version" ou "New Testament" (conferido na coleta de 2026-12-25).
RE_VERSAO = re.compile(r"\b(Bible|Version|New Testament)\b")


def tipo(nome):
    """None = pessoa; senão 'coletivo' | 'versao' | 'instituicao' | 'dupla'."""
    if nome in EXPLICITOS:
        return EXPLICITOS[nome]
    if nome in COLETIVOS:
        return "coletivo"
    if RE_INSTITUICAO.search(nome):
        return "instituicao"
    if RE_VERSAO.search(nome):
        return "versao"
    return None


def carregar(nome):
    with open(os.path.join(DATA, nome), encoding="utf-8") as f:
        return json.load(f)


def autores_do_livro(livro):
    return [p.strip() for p in (livro.get("a") or "").split(";") if p.strip()]


def main():
    meta = carregar("meta.json")
    horror_ids = set(carregar("horror.json")["ids"])

    catalogo = []
    for nome in meta["chunks"]:
        catalogo.extend(carregar(nome))
    # Títulos em português de fontes livres fora do LibriVox (ids ext-…)
    try:
        catalogo.extend(carregar("portugues-extra.json").get("livros", []))
    except FileNotFoundError:
        pass

    por_autor = {}
    sem_autor = 0
    coautorias_extras = 0  # autores além do primeiro, somando todos os livros
    for livro in catalogo:
        nomes = autores_do_livro(livro)
        if not nomes:
            sem_autor += 1
            continue
        coautorias_extras += len(nomes) - 1
        for nome in nomes:
            a = por_autor.setdefault(nome, {
                "livros": [], "idiomas": Counter(), "p": 0, "h": 0})
            a["livros"].append(livro)
            a["idiomas"][livro["l"]] += 1
            if livro["l"] == "Portuguese":
                a["p"] += 1
            if livro["i"] in horror_ids:
                a["h"] += 1

    autores = []
    for nome, a in por_autor.items():
        idiomas = dict(sorted(a["idiomas"].items(),
                              key=lambda kv: (-kv[1], kv[0])))
        principal = next(iter(idiomas))
        com_capa = [b for b in a["livros"] if b.get("c")]
        com_capa.sort(key=lambda b: (b["l"] != principal,
                                     (b.get("a") or "").strip() != nome,
                                     -b.get("s", 0), str(b["i"])))
        item = {"n": nome, "q": len(a["livros"]), "l": idiomas}
        if a["p"]:
            item["p"] = a["p"]
        if a["h"]:
            item["h"] = a["h"]
        if com_capa:
            item["c"] = com_capa[0]["c"]
            item["ci"] = com_capa[0]["i"]
        tp = tipo(nome)
        if tp:
            item["tp"] = tp
        autores.append(item)

    autores.sort(key=lambda x: (-x["q"], x["n"].casefold()))

    soma = sum(x["q"] for x in autores)
    tipos = Counter(x["tp"] for x in autores if "tp" in x)
    saida = {
        "meta": {
            "gerado_em": datetime.now(timezone.utc).strftime(
                "%Y-%m-%dT%H:%M:%SZ"),
            "fonte": "data/catalog-*.json (catálogo LibriVox local) + "
                     "data/portugues-extra.json (fontes livres PT) + "
                     "data/horror.json; gerado sem rede por "
                     "tools/collect_autores.py",
            "total_autores": len(autores),
            "total_livros_catalogo": len(catalogo),
            "livros_sem_autor": sem_autor,
            "soma_livros_por_autor": soma,
            "regra_coautoria": "campo `a` separado por ';' e aparado; "
                               "livro com N autores conta 1 para cada um; "
                               "soma = livros - sem_autor + coautorias "
                               "além do primeiro autor",
            "coautorias_extras": coautorias_extras,
            "autores_com_portugues": sum(1 for x in autores if x.get("p")),
            "autores_com_horror": sum(1 for x in autores if x.get("h")),
            "autores_sem_capa": sum(1 for x in autores if "c" not in x),
            "nao_pessoas": dict(sorted(tipos.items())),
            "campos": "n=nome, q=livros (incl. coautorias), "
                      "l=idiomas{idioma:qtd}, p=livros em português "
                      "(omitido=0), h=livros de horror (omitido=0), "
                      "c=capa representativa (omitida=sem capa), "
                      "ci=id do livro da capa, tp=tipo não-pessoa "
                      "(omitido=pessoa): coletivo|versao|instituicao|dupla",
            "capa_regra": "livro com capa, preferindo idioma principal "
                          "do autor, autoria única e maior duração "
                          "(desempate: menor id)",
            "ordenacao": "q desc, nome asc; front pode reordenar/filtrar "
                         "(p>0, h>0, tp) sem nova coleta",
        },
        "autores": autores,
    }

    # --- validações internas ---
    erros = []
    if soma != len(catalogo) - sem_autor + coautorias_extras:
        erros.append(f"soma {soma} != {len(catalogo)} - {sem_autor} "
                     f"+ {coautorias_extras}")
    if len({x["n"] for x in autores}) != len(autores):
        erros.append("nomes duplicados")
    if any(not x["n"].strip() or x["q"] < 1 for x in autores):
        erros.append("autor vazio ou com q < 1")
    if any(sum(x["l"].values()) != x["q"] for x in autores):
        erros.append("idiomas não somam q em algum autor")
    if sum(x.get("p", 0) for x in autores) < saida["meta"]["autores_com_portugues"]:
        erros.append("contagem de autores com PT inconsistente")

    destino = os.path.join(DATA, "autores.json")
    with open(destino, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))

    tamanho = os.path.getsize(destino)
    m = saida["meta"]
    print(f"catálogo          : {len(catalogo)} livros "
          f"({sem_autor} sem autor, excluídos)")
    print(f"autores individuais: {len(autores)}")
    print(f"soma livros/autor : {soma} "
          f"(= {len(catalogo)} - {sem_autor} + {coautorias_extras} coautorias)")
    print(f"com português     : {m['autores_com_portugues']} autores")
    print(f"com horror        : {m['autores_com_horror']} autores")
    print(f"sem capa          : {m['autores_sem_capa']} autores")
    print(f"não-pessoas       : {m['nao_pessoas']}")
    print(f"autores.json      : {tamanho} bytes ({tamanho / 1024:.1f} KiB)")
    if erros:
        for erro in erros:
            print(f"ERRO: {erro}", file=sys.stderr)
        return 1
    print("validação interna OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())

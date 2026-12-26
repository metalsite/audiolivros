#!/usr/bin/env python3
"""Gera data/essencial.json: subconjunto para a primeira pintura rápida.

União (sem duplicar por id) dos livros em português (l == "Portuguese")
com a prateleira horror (ids de data/horror.json), a partir dos chunks
data/catalog-*.json listados em data/meta.json. Mesmos campos compactos
(i,t,a,l,d,s,n,c) e mesma ordem do catálogo completo.

Reexecutável, só lê arquivos locais (sem rede):
    python3 tools/collect_essencial.py
Valida que todos os PT e todos os horror estão no essencial e imprime
contagens e tamanho. Sai com erro (exit 1) se alguma validação falhar.
"""
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(BASE, "data")
CAMPOS = ("i", "t", "a", "l", "d", "s", "n", "c")


def carregar(nome):
    with open(os.path.join(DATA, nome), encoding="utf-8") as f:
        return json.load(f)


def main():
    meta = carregar("meta.json")
    horror = carregar("horror.json")
    horror_ids = set(horror["ids"])

    catalogo = []
    for nome in meta["chunks"]:
        catalogo.extend(carregar(nome))

    pt_ids = {livro["i"] for livro in catalogo if livro["l"] == "Portuguese"}
    # Horror PT de fontes livres (ids ext-…) mora em portugues-extra.json,
    # carregado à parte pelo front na etapa 1 — não entra no essencial.
    try:
        extra_ids = {l["i"] for l in carregar("portugues-extra.json").get("livros", [])}
    except FileNotFoundError:
        extra_ids = set()
    horror_ids = horror_ids - extra_ids
    alvo = pt_ids | horror_ids

    essencial, vistos = [], set()
    for livro in catalogo:
        if livro["i"] in alvo and livro["i"] not in vistos:
            vistos.add(livro["i"])
            essencial.append({campo: livro[campo] for campo in CAMPOS})

    # --- validações ---
    ids = [livro["i"] for livro in essencial]
    erros = []
    if len(ids) != len(set(ids)):
        erros.append("ids duplicados no essencial")
    if not pt_ids <= set(ids):
        erros.append(f"faltam {len(pt_ids - set(ids))} livros em português")
    if not horror_ids <= set(ids):
        erros.append(f"faltam {len(horror_ids - set(ids))} livros de horror")
    if any(tuple(livro) != CAMPOS for livro in essencial):
        erros.append("campos fora do padrão compacto (i,t,a,l,d,s,n,c)")

    saida = os.path.join(DATA, "essencial.json")
    with open(saida, "w", encoding="utf-8") as f:
        json.dump(essencial, f, ensure_ascii=False, separators=(",", ":"))

    tamanho = os.path.getsize(saida)
    print(f"catálogo completo : {len(catalogo)} livros")
    print(f"português (PT)    : {len(pt_ids)}")
    print(f"horror            : {len(horror_ids)}")
    print(f"PT ∩ horror       : {len(pt_ids & horror_ids)}")
    print(f"essencial (união) : {len(essencial)} livros, {tamanho} bytes "
          f"({tamanho / 1024:.1f} KiB) -> data/essencial.json")
    if erros:
        for erro in erros:
            print(f"ERRO: {erro}", file=sys.stderr)
        return 1
    print("validação OK: todos os PT e todos os horror presentes, sem duplicados")
    return 0


if __name__ == "__main__":
    sys.exit(main())

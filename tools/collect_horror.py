#!/usr/bin/env python3
"""Coleta a prateleira Horror e terror cósmico do app Audiolivros.

Fontes (sem inventar títulos):
1. Gêneros oficiais do LibriVox via API: "Horror & Supernatural Fiction"
   e "Gothic Fiction" (todos os ids, paginando com limit=500 e pausa).
2. Autores internacionais centrais de horror/terror cósmico/weird cujas
   obras no catálogo entram inteiras (curadoria abaixo, nomes completos).
3. Obras específicas de horror de autores mais amplos (título+autor).

Saída: data/horror.json com ids, contagens por gênero/autor e data.
Uso: python3 tools/collect_horror.py   (a partir da raiz do repositório)
Depois de rodar: subir a VERSAO em sw.js e republicar.
"""
import glob
import json
import time
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://librivox.org/api/feed/audiobooks/"
GENEROS = ["Horror & Supernatural Fiction", "Gothic Fiction"]

# Autores internacionais de terror cósmico / weird / horror clássico:
# todas as obras deles no catálogo entram na prateleira.
AUTORES = [
    # terror cósmico e weird
    "H. P. Lovecraft", "Robert W. Chambers", "Arthur Machen",
    "Algernon Blackwood", "William Hope Hodgson", "Clark Ashton Smith",
    "Lord Dunsany", "M. R. James", "Ambrose Bierce", "Robert E. Howard",
    "Fritz Leiber", "Henry Kuttner", "Donald Wandrei",
    "Frank Belknap Long", "Seabury Quinn", "E. Hoffmann Price",
    "August Derleth", "Manly Wade Wellman", "Abraham Merritt",
    "Ralph Adams Cram", "Walter de la Mare", "Oliver Onions",
    "M. P. Shiel", "Gustav Meyrink", "Hanns Heinz Ewers",
    "Stefan Grabiński", "Joris-Karl Huysmans",
    # horror gótico e clássico
    "Edgar Allan Poe", "Bram Stoker", "Mary Wollstonecraft Shelley",
    "Sheridan Le Fanu", "Ann Radcliffe", "Horace Walpole",
    "Clara Reeve", "Gaston Leroux", "E. T. A. Hoffmann",
    "Théophile Gautier", "Guy de Maupassant", "Prosper Mérimée",
    "Vernon Lee", "Richard Marsh", "W. W. Jacobs",
    "Charlotte Perkins Gilman", "Fitz-James O'Brien",
    "Edward Bulwer-Lytton",
]

# Obras de horror de autores cuja obra completa não é horror:
# (trecho do título, trecho do autor) — casamento sem acento/caixa.
OBRAS = [
    ("Jekyll and Mr. Hyde", "Stevenson"),
    ("Dorian Gray", "Oscar Wilde"),
    ("Canterville Ghost", "Oscar Wilde"),
    ("Turn of the Screw", "Henry James"),
    ("Monkey's Paw", "Jacobs"),
    ("Yellow Wallpaper", "Gilman"),
    ("Lost World", "Arthur Conan Doyle"),
    ("Parasite", "Arthur Conan Doyle"),
    ("Signal-Man", "Charles Dickens"),
    ("Haunted House", "Charles Dickens"),
    ("Legend of Sleepy Hollow", "Washington Irving"),
    ("House of the Seven Gables", "Nathaniel Hawthorne"),
    ("Scarlet Letter", "Nathaniel Hawthorne"),
    ("Beetle", "Richard Marsh"),
    ("Phantom of the Opera", "Gaston Leroux"),
    ("Dracula", "Bram Stoker"),
    ("Frankenstein", "Shelley"),
    ("Carmilla", "Le Fanu"),
]


def norm(s):
    return "".join(
        c for c in unicodedata.normalize("NFD", (s or "").lower())
        if unicodedata.category(c) != "Mn"
    )


def buscar_genero(genero):
    ids, offset = [], 0
    while True:
        q = urllib.parse.urlencode({
            "genre": genero, "format": "json", "limit": 500,
            "offset": offset, "fields": "{id}",
        })
        req = urllib.request.Request(
            API + "?" + q, headers={"User-Agent": "AudiolivrosThyago/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            books = json.load(r).get("books", [])
        ids += [int(b["id"]) for b in books]
        print(f"{genero}: offset {offset} -> {len(books)} (total {len(ids)})")
        if len(books) < 500:
            break
        offset += 500
        time.sleep(3)
    return ids


def main():
    catalogo = []
    for f in sorted(glob.glob("data/catalog-*.json")):
        catalogo += json.load(open(f))
    por_id = {b["i"]: b for b in catalogo}
    print(f"catálogo local: {len(catalogo)} livros")

    generos, ids = {}, set()
    for g in GENEROS:
        gids = [i for i in buscar_genero(g) if i in por_id]
        generos[g] = len(set(gids))
        ids.update(gids)
        time.sleep(3)

    autores = {}
    for autor in AUTORES:
        hits = [b["i"] for b in catalogo if norm(autor) in norm(b.get("a"))]
        if hits:
            autores[autor] = len(hits)
            ids.update(hits)
        else:
            print(f"autor sem obras no catálogo: {autor}")

    obras = 0
    for titulo, autor in OBRAS:
        hits = [b["i"] for b in catalogo
                if norm(titulo) in norm(b.get("t")) and norm(autor) in norm(b.get("a"))]
        obras += len(hits)
        ids.update(hits)

    # Destaques: autores de terror cósmico para a faixa de atalhos do app.
    destaque = ["H. P. Lovecraft", "Edgar Allan Poe", "Bram Stoker",
                "Mary Wollstonecraft Shelley", "Algernon Blackwood",
                "Arthur Machen", "Robert W. Chambers", "M. R. James",
                "Sheridan Le Fanu", "William Hope Hodgson",
                "Robert E. Howard", "Lord Dunsany"]
    saida = {
        "coletado_em": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "fonte": "API oficial do LibriVox (gêneros Horror & Supernatural "
                 "Fiction + Gothic Fiction) e curadoria de autores "
                 "internacionais de horror/terror cósmico sobre o "
                 "catálogo local",
        "total": len(ids),
        "generos": generos,
        "autores": autores,
        "autores_destaque": [a for a in destaque if a in autores],
        "ids": sorted(ids),
    }
    with open("data/horror.json", "w") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))
    idiomas = {}
    for i in ids:
        idiomas[por_id[i]["l"]] = idiomas.get(por_id[i]["l"], 0) + 1
    print(f"horror.json: {len(ids)} títulos únicos; gêneros {generos}; "
          f"{len(autores)} autores; obras específicas casadas {obras}")
    print("idiomas:", dict(sorted(idiomas.items(), key=lambda x: -x[1])))


if __name__ == "__main__":
    main()

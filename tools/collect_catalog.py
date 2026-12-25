#!/usr/bin/env python3
"""Coleta o catálogo completo da API oficial do LibriVox.

Uso: python3 tools/collect_catalog.py
Gera data/catalog-N.json (chunks) + data/meta.json.
Respeitoso: 1 página (limit=500) a cada ~3 segundos, com retry.
Campos enxutos por livro (chaves curtas para caber no GitHub Pages):
  i=id, t=título, a=autores (texto), l=idioma, d=duração "H:MM:SS",
  s=duração em segundos, n=nº de capítulos, c=capa thumbnail (URL completa ou "")
"""
import json, os, sys, time, urllib.request, urllib.error
from collections import Counter
from datetime import datetime, timezone

BASE = "https://librivox.org/api/feed/audiobooks"
LIMIT = 500
CHUNK = 2000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")


def fetch(offset):
    url = f"{BASE}?format=json&limit={LIMIT}&offset={offset}&coverart=1"
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "audiolivros-catalog-collector/1.0 (uso pessoal; contato via GitHub metalsite)"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            print(f"  tentativa {attempt+1} offset={offset} falhou: {e}", flush=True)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"Falha definitiva no offset {offset}")


def slim(b):
    authors = []
    for a in b.get("authors") or []:
        name = " ".join(x for x in [(a.get("first_name") or "").strip(), (a.get("last_name") or "").strip()] if x)
        if name:
            authors.append(name)
    def toint(v):
        try:
            return int(v)
        except (TypeError, ValueError):
            return 0
    return {
        "i": toint(b.get("id")),
        "t": (b.get("title") or "").strip(),
        "a": "; ".join(authors),
        "l": (b.get("language") or "").strip(),
        "d": (b.get("totaltime") or "").strip(),
        "s": toint(b.get("totaltimesecs")),
        "n": toint(b.get("num_sections")),
        "c": (b.get("coverart_thumbnail") or "").strip(),
    }


def main():
    os.makedirs(DATA, exist_ok=True)
    books, seen, offset = [], set(), 0
    while True:
        page = fetch(offset).get("books") or []
        print(f"offset={offset} recebidos={len(page)} acumulado={len(books)}", flush=True)
        if not page:
            break
        for b in page:
            s = slim(b)
            if s["i"] and s["i"] not in seen:
                seen.add(s["i"])
                books.append(s)
        if len(page) < LIMIT:
            break
        offset += LIMIT
        time.sleep(3)

    books.sort(key=lambda x: x["i"])
    # remove chunks antigos
    for f in os.listdir(DATA):
        if f.startswith("catalog-") and f.endswith(".json"):
            os.remove(os.path.join(DATA, f))
    chunks = []
    for k in range(0, len(books), CHUNK):
        name = f"catalog-{len(chunks)}.json"
        with open(os.path.join(DATA, name), "w", encoding="utf-8") as fh:
            json.dump(books[k:k + CHUNK], fh, ensure_ascii=False, separators=(",", ":"))
        chunks.append(name)
    langs = Counter(b["l"] or "(sem idioma)" for b in books)
    meta = {
        "fonte": "API oficial do LibriVox — https://librivox.org/api/feed/audiobooks (docs: https://librivox.org/api/info)",
        "coletado_em": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "total": len(books),
        "idiomas": dict(sorted(langs.items(), key=lambda kv: -kv[1])),
        "chunks": chunks,
        "campos": "i=id, t=título, a=autores, l=idioma, d=duração, s=segundos, n=capítulos, c=capa thumbnail",
    }
    with open(os.path.join(DATA, "meta.json"), "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=1)
    print(json.dumps({k: meta[k] for k in ("total", "coletado_em")}, ensure_ascii=False))
    print("Portuguese:", langs.get("Portuguese", 0), "| idiomas:", len(langs))
    print("chunks:", chunks)


if __name__ == "__main__":
    sys.exit(main())

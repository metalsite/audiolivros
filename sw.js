/* Service worker — Audiolivros v9.
   Estratégias (para nunca misturar versões):
   - HTML/JS/CSS/manifest E dados do catálogo (data/*.json?v=9):
     NETWORK-FIRST com revalidação (cache:"no-cache"); cache só como
     reserva offline, com correspondência exata de URL — app.js?v=9 e
     data/horror.json?v=9 nunca recebem a versão antiga do cache.
     (Correção v9: até a v8 os dados eram stale-while-revalidate com
     ignoreSearch e URL sem versão; na versão só-português isso prendeu
     visitantes nos dados antigos após uma publicação, porque o
     precache/revalidação batiam no cache HTTP do GitHub Pages
     (max-age=600) e regravavam o JSON velho no cache novo. A completa
     tinha o mesmo risco latente.)
   - Ícones: stale-while-revalidate com correspondência exata.
     data/autores.json?v=9 NÃO entra no precache (carregamento
     preguiçoso da seção Autores); entra no cache ao ser buscado.
   - Áudio é streaming do Archive.org: nunca entra no cache.
   Ao publicar uma versão nova, aumente a versão abaixo, o ?v= dos
   assets no index.html E o ?v= dos dados no app.js/precache. */
const VERSAO = "audiolivros-v9";
const SHELL = ["./", "index.html", "styles.css?v=9", "app.js?v=9",
               "manifest.webmanifest?v=9", "icon.svg",
               "icons/icon-192.png", "icons/icon-512.png",
               "icons/icon-maskable-512.png",
               "data/meta.json?v=9", "data/horror.json?v=9",
               "data/essencial.json?v=9", "data/portugues-extra.json?v=9"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(VERSAO)
      // Item a item: um arquivo ainda não publicado não pode derrubar a
      // instalação inteira. cache:"reload": precache nunca aceita
      // resposta do cache HTTP (era assim que dado antigo entrava no
      // cache da versão nova).
      .then((cache) => Promise.allSettled(SHELL.map((url) =>
        cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(
        // Só caches DESTA versão (audiolivros-vN): a origem é a mesma da
        // versão só-português (audiolivros-pt-vN), que não pode ser
        // apagada daqui — até a v8 este filtro apagava todos os outros.
        chaves.filter((k) => /^audiolivros-v\d+$/.test(k) && k !== VERSAO)
          .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function ehCodigo(url, request) {
  return request.mode === "navigate" ||
    /\.(?:html|js|css|webmanifest)$/.test(url.pathname);
}
function ehDados(url) {
  return /\/data\/[^/]+\.json$/.test(url.pathname);
}

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET") return;
  // Só o próprio site: API do LibriVox, capas e áudio vão direto à rede.
  if (url.origin !== self.location.origin) return;

  if (ehCodigo(url, ev.request) || ehDados(url)) {
    // Network-first com revalidação: versão nova completa assim que
    // houver rede; correspondência exata no reserva offline.
    ev.respondWith(
      fetch(ev.request.url, { cache: "no-cache" })
        .then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(VERSAO).then((cache) => cache.put(ev.request, copia));
          }
          return resp;
        })
        .catch(async () => {
          const cache = await caches.open(VERSAO);
          const exato = await cache.match(ev.request);
          if (exato) return exato;
          if (ev.request.mode === "navigate") {
            const pagina = await cache.match("index.html");
            if (pagina) return pagina;
          }
          throw new Error("offline e sem cache para " + url.pathname);
        })
    );
    return;
  }

  // Ícones e demais estáticos: stale-while-revalidate, URL exata.
  ev.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const emCache = await cache.match(ev.request);
      const daRede = fetch(ev.request)
        .then((resp) => { if (resp.ok) cache.put(ev.request, resp.clone()); return resp; })
        .catch(() => emCache);
      return emCache || daRede;
    })
  );
});

/* Service worker — Audiolivros v7.
   Estratégias (para nunca misturar versões):
   - HTML/JS/CSS/manifest: NETWORK-FIRST (rede primeiro; cache só como
     reserva offline, com correspondência exata de URL — app.js?v=6 nunca
     recebe um app.js antigo do cache).
   - Dados do catálogo (data/*.json) e ícones: stale-while-revalidate
     (abre rápido/offline e atualiza em segundo plano). data/autores.json
     NÃO entra no precache (carregamento preguiçoso da seção Autores);
     ele entra no cache pelo SWR depois do primeiro uso.
   - Áudio é streaming do Archive.org: nunca entra no cache.
   Ao publicar uma versão nova, aumente a versão abaixo E o ?v= dos
   assets no index.html. */
const VERSAO = "audiolivros-v7";
const SHELL = ["./", "index.html", "styles.css?v=6", "app.js?v=6",
               "manifest.webmanifest?v=6", "icon.svg",
               "icons/icon-192.png", "icons/icon-512.png",
               "icons/icon-maskable-512.png",
               "data/meta.json", "data/horror.json", "data/essencial.json",
               "data/portugues-extra.json"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(VERSAO)
      // Item a item: um arquivo ainda não publicado (ex.: PNGs/essencial)
      // não pode derrubar a instalação inteira do service worker.
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(
        chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function ehCodigo(url, request) {
  return request.mode === "navigate" ||
    /\.(?:html|js|css|webmanifest)$/.test(url.pathname);
}

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET") return;
  // Só o próprio site: API do LibriVox, capas e áudio vão direto à rede.
  if (url.origin !== self.location.origin) return;

  if (ehCodigo(url, ev.request)) {
    // Network-first: versão nova completa assim que houver rede.
    ev.respondWith(
      fetch(ev.request)
        .then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(VERSAO).then((cache) => cache.put(ev.request, copia));
          }
          return resp;
        })
        .catch(async () => {
          const cache = await caches.open(VERSAO);
          // Correspondência exata (sem ignoreSearch): nunca serve código
          // de outra versão no lugar do pedido.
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

  // Dados/ícones: stale-while-revalidate.
  ev.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const emCache = await cache.match(ev.request, { ignoreSearch: true });
      const daRede = fetch(ev.request)
        .then((resp) => { if (resp.ok) cache.put(ev.request, resp.clone()); return resp; })
        .catch(() => emCache);
      return emCache || daRede;
    })
  );
});

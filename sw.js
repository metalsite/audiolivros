/* Service worker — Audiolivros.
   Cache do app shell + dados do catálogo (stale-while-revalidate).
   Áudio é streaming do Archive.org: nunca entra no cache.
   Ao publicar uma versão nova, aumente a versão abaixo. */
const VERSAO = "audiolivros-v2";
const SHELL = ["./", "index.html", "styles.css", "app.js",
               "manifest.webmanifest", "icon.svg", "data/meta.json",
               "data/horror.json"];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== "GET") return;
  // Só o próprio site: API do LibriVox, capas e áudio vão direto à rede.
  if (url.origin !== self.location.origin) return;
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

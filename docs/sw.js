// Guarda o app no aparelho para abrir rápido e sem internet.
// Os dados vêm de /api e nunca passam por este cache (o app guarda a última leitura sozinho).
const VERSION = "safra-v26";
const SHELL = ["./", "index.html", "style.css", "app.js", "janela.js", "stats.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  // rede primeiro (pega versão nova), cache se estiver offline ou se a rede demorar mais de 4 s (sinal fraco).
  // "no-cache" confere com o GitHub Pages a cada vez: sem isso o navegador usa a cópia de até 10 min e a versão nova demora a aparecer
  const net = fetch(e.request, { cache: "no-cache" }).then(async (res) => {
    if (res.ok) { const copy = res.clone(); const c = await caches.open(VERSION); await c.put(e.request, copy); }
    return res;
  });
  const saved = () => caches.match(e.request).then((r) => r || (e.request.mode === "navigate" ? caches.match("index.html") : undefined));
  const slow = new Promise((ok) => setTimeout(ok, 4000)).then(saved).then((r) => r || net);
  e.respondWith(Promise.race([net, slow]).catch(async () => (await saved()) || Response.error()));
  e.waitUntil(net.catch(() => {}));
});

// avisos no celular (Web Push)
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Safra", {
    body: d.body || "", tag: d.tag || undefined, icon: "icons/icon-192.png", badge: "icons/icon-192.png",
    data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of wins) { c.postMessage({ go: url }); if ("focus" in c) return c.focus(); }
    return self.clients.openWindow(url);
  })());
});

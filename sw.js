/* الجمعية هوم — service worker */
const CACHE = "algam3ya-v20";
const ASSETS = ["./", "./index.html", "./admin.html", "./delivery.html", "./config.js", "./api.js", "./img.js", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // الخطوط والـAPI بتروح للنت على طول

  const isPage = req.mode === "navigate" || /\.html?$/.test(url.pathname);
  // الإعدادات والـAPI لازم يجوا من النت الأول — الكاش ممكن يمسك نسخة قديمة
  const isLive = /\/(config|api)\.js$/.test(url.pathname);
  if (isPage || isLive) {
    e.respondWith(
      fetch(req)
        .then((res) => { caches.open(CACHE).then((c) => c.put(req, res.clone())); return res; })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    }))
  );
});

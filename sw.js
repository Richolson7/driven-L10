/* App shell for the Driven L10 board and the Driven CRM.
   Same-origin pages and scripts are cached after a successful load.
   Supabase and other hosts are left to the network. */
var CACHE = "driven-shell-v1";
var SHELL = [
  "./index.html",
  "./crm.html",
  "./manifest.json",
  "./crm-manifest.json",
  "./icons/icon-l10-180.png",
  "./icons/icon-l10-192.png",
  "./icons/icon-l10-512.png",
  "./icons/icon-crm-180.png",
  "./icons/icon-crm-192.png",
  "./icons/icon-crm-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(SHELL);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key !== CACHE; }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

function shellFallback(url) {
  if (/crm\.html$/.test(url.pathname)) return caches.match("./crm.html");
  return caches.match("./index.html");
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) {
      if (hit) return hit;
      if (req.mode === "navigate") return shellFallback(url);
      return hit;
    });
  }));
});

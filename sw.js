/* App shell only. HTML, scripts, icons, and the two manifests.
   Supabase, JSON, and anything outside this list are never stored. */
var CACHE = "driven-shell-v25";
var PRECACHE = [
  "./index.html",
  "./crm.html",
  "./huddle.html",
  "./vendors.html",
  "./print-scorecard.html",
  "./manifest.json",
  "./crm-manifest.json",
  "./icons/icon-l10-180.png",
  "./icons/icon-l10-192.png",
  "./icons/icon-l10-512.png",
  "./icons/icon-crm-180.png",
  "./icons/icon-crm-192.png",
  "./icons/icon-crm-512.png",
  "./assets/logo-navbar-neon-39ff14.png",
  "./css/driven-shell.css",
  "./js/driven-nav.js",
  "./js/driven-page-cache.js",
  "./js/crm-session-boot.js",
  "./js/crm-db.js",
  "./js/crm-auth.js"
];

function isShell(url) {
  if (url.origin !== self.location.origin) return false;
  if (/access_token|refresh_token|error_description|code=/i.test(url.search + url.hash)) return false;
  var path = url.pathname;
  if (/\/js\/[A-Za-z0-9._-]+\.js$/.test(path)) return true;
  if (/\/css\/[A-Za-z0-9._-]+\.css$/.test(path)) return true;
  if (/\/icons\/icon-(l10|crm)-(180|192|512)\.png$/.test(path)) return true;
  if (/\/assets\/logo-navbar-neon-39ff14\.png$/.test(path)) return true;
  if (/\/(index\.html|crm\.html|huddle\.html|vendors\.html|weekly\.html|print-scorecard\.html|calculator\.html|manifest\.json|crm-manifest\.json|sw\.js)$/.test(path)) return true;
  if (path.endsWith("/")) return true;
  return false;
}

function shellRequest(url) {
  var path = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
  return new Request(url.origin + path);
}

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(PRECACHE);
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

function putShell(url, res) {
  var type = (res.headers.get("content-type") || "").toLowerCase();
  if (res && res.ok && type.indexOf("application/json") < 0) {
    var copy = res.clone();
    caches.open(CACHE).then(function (cache) { cache.put(shellRequest(url), copy); });
  }
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (!isShell(url)) return;
  event.respondWith(caches.match(shellRequest(url)).then(function (hit) {
    var fetched = fetch(req).then(function (res) {
      putShell(url, res);
      return res;
    }).catch(function () {
      if (hit) return hit;
      if (req.mode === "navigate") return shellFallback(url);
      return caches.match(req);
    });
    return hit || fetched;
  }));
});

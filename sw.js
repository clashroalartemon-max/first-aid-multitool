/* Офлайн-кэш сайта. Работает только по http(s), в APK не регистрируется. */
var CACHE = "pp-v5.9";

var CORE = [
  "./",
  "./index.html",
  "./npa.html",
  "./alg.html",
  "./method.html",
  "./tests.html",
  "./scenarios.html",
  "./tools.html",
  "./search.html",
  "./guide.html",
  "./glossary.html",
  "./faq.html",
  "./teachers.html",
  "./feedback.html",
  "./about.html",
  "./progress.html",
  "./css/main.css",
  "./css/v2.css",
  "./css/v2-home.css",
  "./css/v2-content.css",
  "./css/v2-mobile.css",
  "./css/v3.css",
  "./css/v4.css",
  "./css/mobile.css",
  "./js/i18n.js",
  "./js/settings.js",
  "./js/effects.js",
  "./js/common.js",
  "./js/ui.js",
  "./js/extras.js",
  "./js/progress.js",
  "./js/pwa.js",
  "./data/npa-list.json",
  "./data/algorithm.json",
  "./data/method-index.json",
  "./data/glossary.json",
  "./data/faq.json",
  "./tests/index.json",
  "./scenarios/index.json",
  "./scenarios/bank.json",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",
  "./manifest.webmanifest"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        CORE.map(function (url) {
          return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req, { cache: "no-store" }).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match("./index.html");
        });
      })
    );
    return;
  }

  var dest = req.destination;
  if (dest === "script" || dest === "style" || dest === "image" || dest === "font") {
    event.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
          return res;
        }).catch(function () {
          return caches.match(new URL(req.url).pathname);
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req); })
  );
});

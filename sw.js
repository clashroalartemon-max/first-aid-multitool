/* Офлайн-кэш сайта. Работает только по http(s), в APK не регистрируется. */
var CACHE = "pp-v10.14";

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
  "./reference.html",
  "./faq.html",
  "./teachers.html",
  "./learner.html",
  "./feedback.html",
  "./about.html",
  "./progress.html",
  "./css/main.css",
  "./css/atlas.css",
  "./css/fonts/serif-700.woff2",
  "./css/fonts/text-400.woff2",
  "./css/fonts/text-700.woff2",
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
  "./js/alg.js",
  "./js/faq.js",
  "./js/feedback.js",
  "./js/glossary.js",
  "./js/reference.js",
  "./js/method.js",
  "./js/npa.js",
  "./js/progress-page.js",
  "./js/scenarios.js",
  "./js/scenario-lab.js",
  "./js/scenario-keys.js",
  "./js/scenario-routes.js",
  "./css/scenario-lab.css",
  "./scenarios/atlas/real1-small.webp",
  "./scenarios/atlas/real1.webp",
  "./scenarios/atlas/real10-small.webp",
  "./scenarios/atlas/real10.webp",
  "./scenarios/atlas/real11-small.webp",
  "./scenarios/atlas/real11.webp",
  "./scenarios/atlas/real2-small.webp",
  "./scenarios/atlas/real2.webp",
  "./scenarios/atlas/real3-small.webp",
  "./scenarios/atlas/real3.webp",
  "./scenarios/atlas/real4-small.webp",
  "./scenarios/atlas/real4.webp",
  "./scenarios/atlas/real5-small.webp",
  "./scenarios/atlas/real5.webp",
  "./scenarios/atlas/real6-small.webp",
  "./scenarios/atlas/real6.webp",
  "./scenarios/atlas/real7-small.webp",
  "./scenarios/atlas/real7.webp",
  "./scenarios/atlas/real8-small.webp",
  "./scenarios/atlas/real8.webp",
  "./scenarios/atlas/real9-small.webp",
  "./scenarios/atlas/real9.webp",

  "./js/learner.js",
  "./js/search.js",
  "./js/teachers.js",
  "./js/lesson-builder.js",
  "./js/question-bank.js",
  "./docs/medical-content-versioning.md",
  "./docs/adaptive-learning-methodology.md",
  "./js/incident-builder.js",
  "./js/classroom-core.js",
  "./js/classroom.js",
  "./js/classroom-analytics.js",
  "./js/classroom-live.js",
  "./js/classroom-teams.js",
  "./js/classroom-export.js",
  "./js/tests.js",
  "./css/tests.css",
  "./js/tools.js",
  "./js/i18n-zh.json",
  "./js/progress.js",
  "./js/adaptive-learning.js",
  "./js/pwa.js",
  "./data/npa-list.json",
  "./data/algorithm.json",
  "./data/method-index.json",
  "./data/medical-review.json",
  "./data/reference-release.json",
  "./data/glossary.json",
  "./data/faq.json",
  "./data/npa-220n.json",
  "./data/npa-323.json",
  "./data/npa-police.json",
  "./data/method/m01-pravovye-osnovy.json",
  "./data/method/m02-osmotr-obstanovki.json",
  "./data/method/m03-krovotecheniya.json",
  "./data/method/m04-slr.json",
  "./data/method/m05-and.json",
  "./data/method/m06-ustoychivoe-polozhenie.json",
  "./data/method/m07-inorodnoe-telo.json",
  "./data/method/m08-ozhogi.json",
  "./data/method/m09-pereohlazhdenie.json",
  "./data/method/m10-otravleniya.json",
  "./data/method/m11-travmy.json",
  "./data/method/m12-sudorogi.json",
  "./data/method/m13-psihologicheskaya-podderzhka.json",
  "./data/method/m14-polozhenie-tela.json",
  "./tests/index.json",
  "./tests/topic-01.json",
  "./tests/topic-02.json",
  "./tests/topic-03.json",
  "./tests/topic-04.json",
  "./tests/topic-05.json",
  "./tests/topic-06.json",
  "./tests/topic-07.json",
  "./tests/topic-08.json",
  "./tests/topic-09.json",
  "./tests/topic-10.json",
  "./tests/topic-11.json",
  "./tests/topic-12.json",
  "./tests/topic-13.json",
  "./tests/topic-14.json",
  "./tests/topic-15.json",
  "./tests/topic-16.json",
  "./scenarios/index.json",
  "./scenarios/bank.json",
  "./scenarios/media/k01-cover.svg",
  "./scenarios/media/k01-e1-o1.svg",
  "./scenarios/media/k01-e1-o2.svg",
  "./scenarios/media/k01-e1-o3.svg",
  "./scenarios/media/k01-e1.svg",
  "./scenarios/media/k01-e2-o1.svg",
  "./scenarios/media/k01-e2-o2.svg",
  "./scenarios/media/k01-e2-o3.svg",
  "./scenarios/media/k01-e2.svg",
  "./scenarios/media/k01-e3-o1.svg",
  "./scenarios/media/k01-e3-o2.svg",
  "./scenarios/media/k01-e3-o3.svg",
  "./scenarios/media/k01-e3.svg",
  "./scenarios/media/k01-e4-o1.svg",
  "./scenarios/media/k01-e4-o2.svg",
  "./scenarios/media/k01-e4-o3.svg",
  "./scenarios/media/k01-e4.svg",
  "./scenarios/media/k01-e5-o1.svg",
  "./scenarios/media/k01-e5-o2.svg",
  "./scenarios/media/k01-e5-o3.svg",
  "./scenarios/media/k01-e5.svg",
  "./scenarios/media/k02-cover.svg",
  "./scenarios/media/k02-e1-o1.svg",
  "./scenarios/media/k02-e1-o2.svg",
  "./scenarios/media/k02-e1-o3.svg",
  "./scenarios/media/k02-e1.svg",
  "./scenarios/media/k02-e2-o1.svg",
  "./scenarios/media/k02-e2-o2.svg",
  "./scenarios/media/k02-e2-o3.svg",
  "./scenarios/media/k02-e2.svg",
  "./scenarios/media/k02-e3-o1.svg",
  "./scenarios/media/k02-e3-o2.svg",
  "./scenarios/media/k02-e3-o3.svg",
  "./scenarios/media/k02-e3.svg",
  "./scenarios/media/k02-e4-o1.svg",
  "./scenarios/media/k02-e4-o2.svg",
  "./scenarios/media/k02-e4-o3.svg",
  "./scenarios/media/k02-e4.svg",
  "./scenarios/media/k03-cover.svg",
  "./scenarios/media/k03-e1-o1.svg",
  "./scenarios/media/k03-e1-o2.svg",
  "./scenarios/media/k03-e1-o3.svg",
  "./scenarios/media/k03-e1.svg",
  "./scenarios/media/k03-e2-o1.svg",
  "./scenarios/media/k03-e2-o2.svg",
  "./scenarios/media/k03-e2-o3.svg",
  "./scenarios/media/k03-e2.svg",
  "./scenarios/media/k03-e3-o1.svg",
  "./scenarios/media/k03-e3-o2.svg",
  "./scenarios/media/k03-e3-o3.svg",
  "./scenarios/media/k03-e3.svg",
  "./scenarios/media/k04-cover.svg",
  "./scenarios/media/k04-e1-o1.svg",
  "./scenarios/media/k04-e1-o2.svg",
  "./scenarios/media/k04-e1-o3.svg",
  "./scenarios/media/k04-e1.svg",
  "./scenarios/media/k04-e2-o1.svg",
  "./scenarios/media/k04-e2-o2.svg",
  "./scenarios/media/k04-e2-o3.svg",
  "./scenarios/media/k04-e2.svg",
  "./scenarios/media/k04-e3-o1.svg",
  "./scenarios/media/k04-e3-o2.svg",
  "./scenarios/media/k04-e3-o3.svg",
  "./scenarios/media/k04-e3.svg",
  "./scenarios/media/k04-e4-o1.svg",
  "./scenarios/media/k04-e4-o2.svg",
  "./scenarios/media/k04-e4-o3.svg",
  "./scenarios/media/k04-e4.svg",
  "./scenarios/media/k05-cover.svg",
  "./scenarios/media/k05-e1-o1.svg",
  "./scenarios/media/k05-e1-o2.svg",
  "./scenarios/media/k05-e1-o3.svg",
  "./scenarios/media/k05-e1.svg",
  "./scenarios/media/k05-e2-o1.svg",
  "./scenarios/media/k05-e2-o2.svg",
  "./scenarios/media/k05-e2-o3.svg",
  "./scenarios/media/k05-e2.svg",
  "./scenarios/media/k05-e3-o1.svg",
  "./scenarios/media/k05-e3-o2.svg",
  "./scenarios/media/k05-e3-o3.svg",
  "./scenarios/media/k05-e3.svg",
  "./scenarios/media/k05-e4-o1.svg",
  "./scenarios/media/k05-e4-o2.svg",
  "./scenarios/media/k05-e4-o3.svg",
  "./scenarios/media/k05-e4.svg",
  "./scenarios/media/k06-cover.svg",
  "./scenarios/media/k06-e1-o1.svg",
  "./scenarios/media/k06-e1-o2.svg",
  "./scenarios/media/k06-e1-o3.svg",
  "./scenarios/media/k06-e1.svg",
  "./scenarios/media/k06-e2-o1.svg",
  "./scenarios/media/k06-e2-o2.svg",
  "./scenarios/media/k06-e2-o3.svg",
  "./scenarios/media/k06-e2.svg",
  "./scenarios/media/k06-e3-o1.svg",
  "./scenarios/media/k06-e3-o2.svg",
  "./scenarios/media/k06-e3-o3.svg",
  "./scenarios/media/k06-e3.svg",
  "./scenarios/media/k06-e4-o1.svg",
  "./scenarios/media/k06-e4-o2.svg",
  "./scenarios/media/k06-e4-o3.svg",
  "./scenarios/media/k06-e4.svg",
  "./scenarios/media/k06-e5-o1.svg",
  "./scenarios/media/k06-e5-o2.svg",
  "./scenarios/media/k06-e5-o3.svg",
  "./scenarios/media/k06-e5.svg",
  "./scenarios/media/k07-cover.svg",
  "./scenarios/media/k07-e1-o1.svg",
  "./scenarios/media/k07-e1-o2.svg",
  "./scenarios/media/k07-e1-o3.svg",
  "./scenarios/media/k07-e1.svg",
  "./scenarios/media/k07-e2-o1.svg",
  "./scenarios/media/k07-e2-o2.svg",
  "./scenarios/media/k07-e2-o3.svg",
  "./scenarios/media/k07-e2.svg",
  "./scenarios/media/k07-e3-o1.svg",
  "./scenarios/media/k07-e3-o2.svg",
  "./scenarios/media/k07-e3-o3.svg",
  "./scenarios/media/k07-e3.svg",
  "./scenarios/media/k08-cover.svg",
  "./scenarios/media/k08-e1-o1.svg",
  "./scenarios/media/k08-e1-o2.svg",
  "./scenarios/media/k08-e1-o3.svg",
  "./scenarios/media/k08-e1.svg",
  "./scenarios/media/k08-e2-o1.svg",
  "./scenarios/media/k08-e2-o2.svg",
  "./scenarios/media/k08-e2-o3.svg",
  "./scenarios/media/k08-e2.svg",
  "./scenarios/media/k08-e3-o1.svg",
  "./scenarios/media/k08-e3-o2.svg",
  "./scenarios/media/k08-e3-o3.svg",
  "./scenarios/media/k08-e3.svg",
  "./scenarios/media/k08-e4-o1.svg",
  "./scenarios/media/k08-e4-o2.svg",
  "./scenarios/media/k08-e4-o3.svg",
  "./scenarios/media/k08-e4.svg",

  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/icon-180.png",
  "./manifest.webmanifest",
  "./css/v5.css",
  "./css/v6.css",
  "./css/theme.css",
  "./css/adaptive-learning.css",
  "./css/classroom.css",
  "./css/teacher-page.css",
  "./css/learning-hub.css",
  "./css/workspaces.css",
  "./en/data/algorithm.json",
  "./en/data/faq.json",
  "./en/data/glossary.json",
  "./en/data/method-index.json",
  "./en/data/medical-review.json",
  "./en/data/method/m01-pravovye-osnovy.json",
  "./en/data/method/m02-osmotr-obstanovki.json",
  "./en/data/method/m03-krovotecheniya.json",
  "./en/data/method/m04-slr.json",
  "./en/data/method/m05-and.json",
  "./en/data/method/m06-ustoychivoe-polozhenie.json",
  "./en/data/method/m07-inorodnoe-telo.json",
  "./en/data/method/m08-ozhogi.json",
  "./en/data/method/m09-pereohlazhdenie.json",
  "./en/data/method/m10-otravleniya.json",
  "./en/data/method/m11-travmy.json",
  "./en/data/method/m12-sudorogi.json",
  "./en/data/method/m13-psihologicheskaya-podderzhka.json",
  "./en/data/method/m14-polozhenie-tela.json",
  "./en/data/npa-220n.json",
  "./en/data/npa-323.json",
  "./en/data/npa-list.json",
  "./en/data/npa-police.json",
  "./en/scenarios/bank.json",
  "./en/scenarios/index.json",
  "./tests/test-01-obiazannosti.json",
  "./tests/test-02-algoritm.json",
  "./tests/test-03-slr-and.json",
  "./tests/test-04-krovotecheniya.json",
  "./tests/test-05-situacii.json",
  "./en/tests/index.json",
  "./en/tests/topic-01.json",
  "./en/tests/topic-02.json",
  "./en/tests/topic-03.json",
  "./en/tests/topic-04.json",
  "./en/tests/topic-05.json",
  "./en/tests/topic-06.json",
  "./en/tests/topic-07.json",
  "./en/tests/topic-08.json",
  "./en/tests/topic-09.json",
  "./en/tests/topic-10.json",
  "./en/tests/topic-11.json",
  "./en/tests/topic-12.json",
  "./en/tests/topic-13.json",
  "./en/tests/topic-14.json",
  "./en/tests/topic-15.json",
  "./en/tests/topic-16.json",
  "./en/tests/test-01-obiazannosti.json",
  "./en/tests/test-02-algoritm.json",
  "./en/tests/test-03-slr-and.json",
  "./en/tests/test-04-krovotecheniya.json",
  "./en/tests/test-05-situacii.json",
  "./zh/data/algorithm.json",
  "./zh/data/faq.json",
  "./zh/data/glossary.json",
  "./zh/data/method-index.json",
  "./zh/data/medical-review.json",
  "./zh/data/npa-220n.json",
  "./zh/data/npa-323.json",
  "./zh/data/npa-list.json",
  "./zh/data/npa-police.json",
  "./zh/data/method/m01-pravovye-osnovy.json",
  "./zh/data/method/m02-osmotr-obstanovki.json",
  "./zh/data/method/m03-krovotecheniya.json",
  "./zh/data/method/m04-slr.json",
  "./zh/data/method/m05-and.json",
  "./zh/data/method/m06-ustoychivoe-polozhenie.json",
  "./zh/data/method/m07-inorodnoe-telo.json",
  "./zh/data/method/m08-ozhogi.json",
  "./zh/data/method/m09-pereohlazhdenie.json",
  "./zh/data/method/m10-otravleniya.json",
  "./zh/data/method/m11-travmy.json",
  "./zh/data/method/m12-sudorogi.json",
  "./zh/data/method/m13-psihologicheskaya-podderzhka.json",
  "./zh/data/method/m14-polozhenie-tela.json",
  "./zh/scenarios/bank.json",
  "./zh/scenarios/index.json",
  "./zh/tests/test-01-obiazannosti.json",
  "./zh/tests/test-02-algoritm.json",
  "./zh/tests/test-03-slr-and.json",
  "./zh/tests/test-04-krovotecheniya.json",
  "./zh/tests/test-05-situacii.json",
  "./zh/tests/index.json",
  "./zh/tests/topic-01.json",
  "./zh/tests/topic-02.json",
  "./zh/tests/topic-03.json",
  "./zh/tests/topic-04.json",
  "./zh/tests/topic-05.json",
  "./zh/tests/topic-06.json",
  "./zh/tests/topic-07.json",
  "./zh/tests/topic-08.json",
  "./zh/tests/topic-09.json",
  "./zh/tests/topic-10.json",
  "./zh/tests/topic-11.json",
  "./zh/tests/topic-12.json",
  "./zh/tests/topic-13.json",
  "./zh/tests/topic-14.json",
  "./zh/tests/topic-15.json",
  "./zh/tests/topic-16.json",
  "./js/i18n-zh.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // De-duplicate entries and fail installation if any required offline asset
      // cannot be fetched. A partially populated cache is unsafe for offline use.
      var requests = Array.from(new Set(CORE)).map(function (url) {
        return new Request(url, { cache: "reload" });
      });
      return cache.addAll(requests).catch(function (err) {
        return caches.delete(CACHE).then(function () { throw err; });
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k.indexOf("pp-v") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })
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
        if (res.ok && !url.search) {
          var copy = res.clone();
          event.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {}));
        }
        return res;
      }).catch(function () {
        // Navigation query strings (for example search.html?q=...) are not
        // part of the precache key. Retry by pathname before falling back home.
        return caches.match(req).then(function (hit) {
          if (hit) return hit;
          return caches.match(url.pathname).then(function (pathHit) {
            return pathHit || caches.match("./index.html");
          });
        });
      })
    );
    return;
  }

  var dest = req.destination;
  if (dest === "script" || dest === "style" || dest === "image" || dest === "font") {
    event.respondWith(
      // Static assets use versioned query strings in HTML; ignore the query so
      // the freshly installed precache is used instead of stale HTTP-cache copies.
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res.ok) {
            var copy = res.clone();
            event.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {}));
          }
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
      if (res.ok) {
        var copy = res.clone();
        event.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {}));
      }
      return res;
    }).catch(function () {
      // The dictionary request includes a version, the precached URL does not.
      if (url.pathname === new URL("./js/i18n-zh.json", self.location.href).pathname) {
        return caches.match(req, { ignoreSearch: true });
      }
      return caches.match(req);
    })
  );
});

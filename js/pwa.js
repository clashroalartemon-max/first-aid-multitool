/* Регистрация service worker: только по http(s), не в APK и не по file:// */
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
      if (reg && reg.active && !reg.installing) return reg.update();
    }).catch(function () {
      /* офлайн-режим недоступен — сайт продолжает работать онлайн */
    });
  });
})();

/* Регистрация service worker: только по http(s), не в APK и не по file:// */
(function () {
  "use strict";
  if (location.hostname==="appassets.androidplatform.net" || !("serviceWorker" in navigator)) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
      if (reg && reg.update) return reg.update();
    }).catch(function () {
      /* Ошибка регистрации или фонового обновления не отменяет работу страницы. */
    });
  });
})();

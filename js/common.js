(function () {
  "use strict";

  var DATA_BASE = "data/";

  var cache = {};

  function resolveUrl(path) {
    return new URL(path, document.baseURI).href;
  }

  function fetchText(path) {
    return fetch(resolveUrl(path), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("Не удалось загрузить " + path + " (код " + r.status + ")");
      return r.text();
    });
  }

  function embedded(path) {
    var map = window.PP_EMBEDDED;
    if (!map || !Object.prototype.hasOwnProperty.call(map, path)) return null;
    return map[path];
  }

  function loadJson(path) {
    if (cache[path]) return cache[path];
    var own = embedded(path);
    var p = own
      ? Promise.resolve(JSON.parse(JSON.stringify(own)))
      : fetchText(path).then(function (t) {
          return JSON.parse(t);
        });
    cache[path] = p;
    return p;
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/\s+/g, " ")
      .trim();
  }

  function query(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  }

  function renderError(el, err) {
    var hint =
      location.protocol === "file:"
        ? "Сайт открыт по протоколу file://. Браузер запрещает странице читать локальные JSON-файлы. Запустите сайт через локальный сервер или разместите его на статическом хостинге. Инструкция — в файле README.md."
        : "Проверьте, что файл находится на месте и доступен серверу.";
    el.innerHTML =
      '<div class="notice danger"><strong>Не удалось загрузить данные.</strong><p>' +
      escapeHtml(err && err.message ? err.message : String(err)) +
      "</p><p>" +
      escapeHtml(hint) +
      "</p></div>";
  }

  function scrollToTop() {
    if (location.hash) {
      var el = document.getElementById(location.hash.slice(1));
      if (el) {
        el.scrollIntoView({ block: "start" });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }

  window.PP = {
    DATA_BASE: DATA_BASE,
    loadJson: loadJson,
    fetchText: fetchText,
    escapeHtml: escapeHtml,
    normalizeText: normalizeText,
    query: query,
    renderError: renderError,
    scrollToTop: scrollToTop
  };

  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.getElementById("main-nav");
    if (toggle && nav) {
      toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
      nav.addEventListener("click", function (e) {
        if (e.target.tagName === "A" && window.innerWidth <= 1020) {
          nav.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }

    var toTop = document.getElementById("to-top");
    if (toTop) {
      window.addEventListener("scroll", function () {
        toTop.classList.toggle("show", window.scrollY > 420);
      });
      toTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
  });
})();

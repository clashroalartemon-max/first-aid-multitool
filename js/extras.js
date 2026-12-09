/* Общие дополнения: меню «Ещё», ссылки в подвале, быстрый отчёт об ошибке. */
(function () {
  "use strict";

  var LINKS = [
    { href: "guide.html", title: "Как пользоваться", text: "Карта разделов и режимы" },
    { href: "glossary.html", title: "Глоссарий", text: "Термины первой помощи" },
    { href: "faq.html", title: "Вопросы и ответы", text: "Коротко о частом" },
    { href: "teachers.html", title: "Преподавателю", text: "Планы занятий и печать" },
    { href: "progress.html", title: "Мой прогресс", text: "Баллы и достижения" },
    { href: "feedback.html", title: "Обратная связь", text: "Ошибка, вопрос, отзыв" },
    { href: "about.html", title: "О ресурсе", text: "Паспорт, ИБ, версии" }
  ];

  function currentFile() {
    return (location.pathname.split("/").pop() || "index.html").toLowerCase();
  }

  function buildNav() {
    var nav = document.getElementById("main-nav");
    if (!nav || nav.querySelector(".nav-more")) return;
    var d = document.createElement("details");
    d.className = "nav-more";
    var menu = LINKS.map(function (l) {
      return '<a href="' + l.href + '"><b>' + l.title + "</b><span>" + l.text + "</span></a>";
    }).join("");
    d.innerHTML = "<summary>Ещё</summary><div class=\"nav-more-menu\">" + menu + "</div>";
    var jump = nav.querySelector(".search-jump");
    if (jump) nav.insertBefore(d, jump);
    else nav.appendChild(d);

    var menu = d.querySelector(".nav-more-menu");

    function place() {
      if (!d.open || window.innerWidth <= 1020) return;
      var r = d.getBoundingClientRect();
      var w = menu.offsetWidth || 250;
      var left = Math.min(r.right - w, window.innerWidth - w - 10);
      menu.style.top = Math.round(r.bottom + 8) + "px";
      menu.style.left = Math.max(10, Math.round(left)) + "px";
    }

    d.addEventListener("toggle", function () {
      if (d.open) requestAnimationFrame(place);
    });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", function () { if (d.open) d.open = false; }, { passive: true });

    document.addEventListener("click", function (e) {
      if (!d.open) return;
      if (!d.contains(e.target)) d.open = false;
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { d.open = false; d.querySelector("summary").focus(); }
    });
  }

  function buildFooter() {
    var footer = document.querySelector(".site-footer .container");
    if (!footer || footer.querySelector(".footer-extra")) return;
    var here = currentFile();
    var row = document.createElement("div");
    row.className = "footer-extra";
    row.innerHTML = LINKS.map(function (l) {
      var on = l.href === here ? ' style="color:#fff;font-weight:700"' : "";
      return '<a href="' + l.href + '"' + on + ">" + l.title + "</a>";
    }).join("");
    footer.appendChild(row);

    var note = footer.querySelector(".footer-note");
    if (note && !footer.querySelector(".footer-version")) {
      var v = document.createElement("p");
      v.className = "footer-note footer-version";
      v.style.opacity = ".8";
      v.innerHTML = "Версия 4.0 · декабрь 2026 · <a href=\"about.html#versions\" style=\"color:inherit;text-decoration:underline\">что нового</a>";
      footer.appendChild(v);
    }
  }

  function closeOnNavigate() {
    var d = document.querySelector(".nav-more");
    if (!d) return;
    d.addEventListener("click", function (e) {
      if (e.target.closest("a")) d.open = false;
    });
  }


  var CONTENT_RU = { "guide.html": 1, "glossary.html": 1, "faq.html": 1, "teachers.html": 1, "about.html": 1 };

  function updateLangNote() {
    var main = document.querySelector("main");
    if (!main) return;
    var file = currentFile();
    var en = document.documentElement.getAttribute("lang") === "en";
    var need = en && CONTENT_RU[file];
    var note = main.querySelector(".pp-lang-note");
    if (!need) { if (note) note.remove(); return; }
    if (note) return;
    note = document.createElement("div");
    note.className = "pp-lang-note";
    note.textContent = "Navigation is translated; reference and training materials are in Russian.";
    main.insertBefore(note, main.firstChild);
  }

  function watchLang() {
    updateLangNote();
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(updateLangNote).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
  }

  function init() {
    var searchBtn = document.querySelector(".search-jump button");
    if (searchBtn) searchBtn.title = "Поиск по сайту (Ctrl+K)";
    buildNav();
    buildFooter();
    closeOnNavigate();
    if (window.PP_SETTINGS && window.PP_SETTINGS.applyLang) {
      try { window.PP_SETTINGS.applyLang(); } catch (e) {}
    }
    watchLang();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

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

  function buildFooter() {
    var footer = document.querySelector(".site-footer .container");
    if (!footer || footer.querySelector(".footer-extra")) return;
    var here = currentFile();
    var row = document.createElement("div");
    row.className = "footer-extra";
    var knowledge = window.PP_KNOWLEDGE_LOCALE;
    var en = ["How to use", "Glossary", "FAQ", "For teachers", "My progress", "Feedback", "About"];
    var zh = ["使用说明", "术语表", "问答", "教师专区", "我的进度", "反馈", "关于本站"];
    row.innerHTML = LINKS.map(function (l, i) {
      var on = l.href === here ? ' style="color:#fff;font-weight:700"' : "";
      var locale = knowledge ? ' data-atlas-en="' + en[i] + '" data-atlas-zh="' + zh[i] + '"' : "";
      return '<a href="' + l.href + '"' + on + locale + ">" + l.title + "</a>";
    }).join("");
    footer.appendChild(row);

    var brand = document.createElement("div");
    brand.className = "footer-para-mark";
    brand.setAttribute("role", "img");
    brand.setAttribute("aria-label", "Пара следов — знак проекта");
    brand.setAttribute("data-atlas-en", "Para traces — project mark");
    brand.setAttribute("data-atlas-zh", "“双足迹”项目标志");
    brand.style.cssText = "display:flex;align-items:center;gap:8px;margin:12px 0 4px;max-width:180px;color:inherit";
    brand.innerHTML = '<span style="display:inline-flex;width:52px;height:34px;flex:none" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 192" aria-hidden="true" focusable="false"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#2459CD" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#2459CD" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#2459CD" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#2459CD" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#007D81" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#007D81" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#2459CD"/><g transform="translate(300 0) scale(-1 1)"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#007D81" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#007D81" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#007D81" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#007D81" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#2459CD" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#2459CD" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#007D81"/></g></svg></span><span data-atlas-en="Para traces" data-atlas-zh="双足迹" style="font-size:.78rem;line-height:1.2;opacity:.82">Пара следов</span>';
    if (note) footer.insertBefore(brand, note);
    else footer.appendChild(brand);

    var note = footer.querySelector(".footer-note");
    if (note && !footer.querySelector(".footer-version")) {
      var v = document.createElement("p");
      v.className = "footer-note footer-version";
      v.style.opacity = ".8";
      if (knowledge) {
        v.innerHTML = '<a href="about.html#versions" data-atlas-en="Version information" data-atlas-zh="版本信息">Сведения о версии</a>';
        footer.appendChild(v);
        return;
      }
      v.innerHTML = "Версия RC1 · сборка 4.8.5-debug · 18 декабря 2026 · <a href=\"about.html#versions\" style=\"color:inherit;text-decoration:underline\">что нового</a>";
      footer.appendChild(v);
    }
  }

  var CONTENT_RU = {};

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
    buildFooter();
    if (window.PP_SETTINGS && window.PP_SETTINGS.applyLang) {
      try { window.PP_SETTINGS.applyLang(); } catch (e) {}
    }
    watchLang();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

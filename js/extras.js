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
    { href: "about.html", title: "О ресурсе", text: "Паспорт, ИБ, версии" },
    { href: "memo.html", title: "Памятка", text: "Одна страница на выезд" },
    { href: "field.html", title: "Проверка устройства", text: "Чек-лист перед занятием" }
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
    var en = ["How to use", "Glossary", "FAQ", "For teachers", "My progress", "Feedback", "About", "Field card", "Device check"];
    var zh = ["使用说明", "术语表", "问答", "教师专区", "我的进度", "反馈", "关于本站", "现场卡片", "设备检查"];
    row.innerHTML = LINKS.map(function (l, i) {
      var on = l.href === here ? ' style="color:#fff;font-weight:700"' : "";
      var locale = knowledge ? ' data-atlas-en="' + en[i] + '" data-atlas-zh="' + zh[i] + '"' : "";
      return '<a href="' + l.href + '"' + on + locale + ">" + l.title + "</a>";
    }).join("");
    footer.appendChild(row);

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
      v.innerHTML = "Выпуск 2026.12.5 · 25 декабря 2026 · <a href=\"about.html#versions\" style=\"color:inherit;text-decoration:underline\">что нового</a>";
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

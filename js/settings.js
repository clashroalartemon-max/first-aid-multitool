/* Настройки: тема и язык. Работает на всех страницах. */
(function () {
  "use strict";

  var THEME_KEY = "pp-theme";
  var LANG_KEY = "pp-lang";

  /* Точные русские строки -> английские (интерфейс, навигация, заголовки, кнопки). */
  var STRING_MAP = [
    ["Главная", "Home"],
    ["Нормативные акты", "Legal acts"],
    ["Нормативные правовые акты", "Regulatory legal acts"],
    ["Алгоритм первой помощи", "First aid algorithm"],
    ["Методичка", "Handbook"],
    ["Проверь себя", "Self-test"],
    ["Ситуации", "Scenarios"],
    ["Инструменты", "Tools"],
    ["Меню", "Menu"],
    ["Поиск", "Search"],
    ["Наверх", "Back to top"],
    ["К содержанию", "Skip to content"],
    ["Основная навигация", "Main navigation"],
    ["Поиск по сайту", "Search the site"],
    ["Разобрать ситуацию", "Open a scenario"],
    ["Открыть алгоритм", "Open the algorithm"],
    ["Перейти к методичке", "Open the handbook"],
    ["Начать тест", "Start test"],
    ["Пройти цепочку", "Run the chain"],
    ["К списку ситуаций", "Back to scenarios"],
    ["Показать все варианты", "Show all options"],
    ["Начать заново", "Restart"],
    ["Дальше", "Next"],
    ["Верное решение", "Correct action"],
    ["Решение с ошибкой", "Wrong action"],
    ["Сознание", "Consciousness"],
    ["Дыхание", "Breathing"],
    ["Кровотечение", "Bleeding"],
    ["Источник", "Source"],
    ["Сбросить", "Reset"],
    ["Применить", "Apply"],
    ["Отмена", "Cancel"],
    ["Результат не сохраняется.", "Results are not saved."],
    ["Загрузка…", "Loading…"],
    ["Поиск по ситуациям", "Search scenarios"],
    ["Все уровни", "All levels"],
    ["Базовый", "Basic"],
    ["Средний", "Intermediate"],
    ["Сложный", "Advanced"],
    ["Все темы", "All topics"],
    ["По сложности", "By difficulty"],
    ["По темам", "By topic"],
    ["Цепочки", "Chains"],
    ["из", "of"],
    ["этапов", "stages"],
    ["этапа", "stages"],
    ["этап", "stage"],
    ["Право и обязанности", "Law and duties"],
    ["Безопасность на месте", "Scene safety"],
    ["Вызов скорой и передача", "Calling EMS and handover"],
    ["Кровотечения", "Bleeding"],
    ["Реанимация и АНД", "CPR and AED"],
    ["Удушье и инородное тело", "Choking"],
    ["Травмы", "Injuries"],
    ["Ожоги, холод и перегрев", "Burns, cold, heat"],
    ["Отравления и укусы", "Poisoning and bites"],
    ["Утопление и острые состояния", "Drowning and acute conditions"],
    ["Алгоритм", "Algorithm"],
    ["Тесты", "Tests"],
    ["Ещё", "More"],
    ["Сброс", "Reset"],
    ["Схема", "Diagram"],
    ["Пошаговый режим", "Step-by-step"],
    ["Состояния", "States"],
    ["Назад", "Back"],
    ["Вперёд", "Forward"],
    ["Проверить", "Check"],
    ["Ответить", "Answer"],
    ["Далее", "Next"],
    ["Правильно", "Correct"],
    ["Неверно", "Incorrect"],
    ["Результат", "Result"],
    ["Оценка", "Score"],
    ["Поделиться", "Share"],
    ["Скопировать", "Copy"],
    ["Вернуться к списку", "Back to list"],
    ["Начать", "Start"],
    ["Продолжить", "Continue"],
    ["Завершить", "Finish"],
    ["Попробовать снова", "Try again"],
    ["Показать ответы", "Show answers"],
    ["Скрыть ответы", "Hide answers"],
    ["Следующий вопрос", "Next question"],
    ["Предыдущий вопрос", "Previous question"],
    ["Вопрос", "Question"],
    ["из 5", "of 5"],
    ["Твой результат", "Your result"],
    ["Баллов", "points"],
    ["Разобрать", "Open"],
    ["Разбор действий", "Actions review"],
    ["Ход прохождения не сохраняется", "Progress is not saved"],
    ["Все ситуации собраны в одном файле", "All scenarios are stored in one file"],
    ["Приложение создано для обучения", "Built for training purposes"],
    ["Порядок действий, который экономит минуты", "An action plan that saves minutes"],
    ["Приказ Минздрава России № 220н · с 1 сентября 2024 года", "Russian Ministry of Health Order No. 220n · since 1 September 2024"],
    ["Справочник первой помощи для сотрудников полиции", "First aid reference for police officers"],
    ["ситуаций с разбором", "scenarios explained"],
    ["проверочных тестов", "self-tests"],
    ["статей методички", "handbook articles"],
    ["Как устроен банк ситуаций", "How the scenario bank works"],
    ["Этот сайт не заменяет", "This site does not replace"],
    ["Первая помощь", "First aid"],
    ["сотрудникам полиции", "for police officers"],
  ];

  function getLang() {
    try {
      var l = localStorage.getItem(LANG_KEY);
      return l === "en" ? "en" : "ru";
    } catch (e) {
      return "ru";
    }
  }

  function getTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === "light" || t === "dark" || t === "auto") return t;
    } catch (e) {}
    return "auto";
  }

  function applyTheme() {
    var t = getTheme();
    if (t === "auto") {
      var dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme-source", "auto");
    } else {
      document.documentElement.setAttribute("data-theme", t);
      document.documentElement.setAttribute("data-theme-source", t);
    }
    var btns = document.querySelectorAll("[data-theme-btn]");
    var lang = getLang();
    var cur = document.documentElement.getAttribute("data-theme");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.setAttribute("aria-label", cur === "dark" ? "Light theme" : "Dark theme");
      b.innerHTML = cur === "dark"
        ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
        : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
  }

  function replaceTextEl(el) {
    var text = el.nodeValue || "";
    var t = text.trim();
    if (!t || t.length > 140) return;
    for (var i = 0; i < STRING_MAP.length; i++) {
      if (t === STRING_MAP[i][0]) {
        el.nodeValue = text.replace(t, STRING_MAP[i][1]);
        return;
      }
      if (t.indexOf(STRING_MAP[i][0]) === 0 && t.length < 90) {
        el.nodeValue = text.replace(STRING_MAP[i][0], STRING_MAP[i][1]);
        return;
      }
    }
  }

  function walk(node) {
    var child = node.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 3) {
        replaceTextEl(child);
      } else if (child.nodeType === 1) {
        var tag = child.tagName;
        if (tag !== "SCRIPT" && tag !== "STYLE" && tag !== "CODE" && tag !== "PRE") {
          walk(child);
        }
      }
      child = next;
    }
  }

  function applyLang() {
    var lang = getLang();
    document.documentElement.setAttribute("lang", lang);
    if (lang === "en") {
      walk(document.body);
      document.querySelectorAll("[data-i18n]").forEach(function (el) {
        var key = el.getAttribute("data-i18n");
        var d = { home: "Home", scenarios: "Scenarios" };
        if (d[key]) el.textContent = d[key];
      });
    }
    var langBtns = document.querySelectorAll("[data-lang-btn]");
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].textContent = lang === "en" ? "РУ" : "EN";
      langBtns[j].setAttribute("title", lang === "en" ? "Русский" : "English");
    }
    langApplied = true;
  }

  function ensureControls() {
    var topbar = document.querySelector(".topbar-inner");
    if (!topbar) return;
    if (topbar.querySelector(".pp-controls")) return;
    var wrap = document.createElement("div");
    wrap.className = "pp-controls";

    var themeBtn = document.createElement("button");
    themeBtn.type = "button";
    themeBtn.className = "pp-icon-btn";
    themeBtn.setAttribute("data-theme-btn", "1");
    themeBtn.setAttribute("aria-label", "Dark theme");
    themeBtn.title = "Theme";
    themeBtn.addEventListener("click", function () {
      var t = getTheme();
      var next = t === "dark" ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      applyTheme();
    });
    wrap.appendChild(themeBtn);

    var langBtn = document.createElement("button");
    langBtn.type = "button";
    langBtn.className = "pp-icon-btn pp-lang";
    langBtn.setAttribute("data-lang-btn", "1");
    langBtn.textContent = getLang() === "en" ? "РУ" : "EN";
    langBtn.title = "Language";
    langBtn.addEventListener("click", function () {
      var next = getLang() === "en" ? "ru" : "en";
      try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
      applyLang();
      applyTheme();
    });
    wrap.appendChild(langBtn);

    topbar.appendChild(wrap);
  }

  var translating = false;
  var transTimer = null;
  var langApplied = false;

  function scheduleTranslate() {
    if (transTimer) return;
    transTimer = setTimeout(function () {
      transTimer = null;
      translating = true;
      try {
        applyLang();
      } finally {
        translating = false;
      }
    }, 60);
  }

  function init() {
    ensureControls();
    applyLang();
    applyTheme();
    if (typeof MutationObserver !== "undefined") {
      var mo = new MutationObserver(function (mutations) {
        if (translating) return;
        for (var i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes.length) {
            scheduleTranslate();
            return;
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.PP_SETTINGS = { getLang: getLang, getTheme: getTheme };
})();
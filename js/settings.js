/* Настройки: тема и язык. Работает на всех страницах. */
(function () {
  "use strict";

  var THEME_KEY = "pp-theme";
  var LANG_KEY = "pp-lang";

  /* Русский -> английский. Интерфейс целиком; правовые и учебные тексты
     остаются на русском (это юридический корпус). */
  var DICT = {
    "Главная": "Home",
    "Нормативные акты": "Legal acts",
    "Нормативные правовые акты": "Legal acts",
    "Алгоритм первой помощи": "First aid algorithm",
    "Алгоритм": "Algorithm",
    "Методичка": "Handbook",
    "Проверь себя": "Self-test",
    "Ситуации": "Scenarios",
    "Инструменты": "Tools",
    "Меню": "Menu",
    "Поиск": "Search",
    "Наверх": "Back to top",
    "Перейти к содержанию": "Skip to content",
    "Основная навигация": "Main navigation",
    "Поиск по сайту": "Search the site",
    "Разобрать ситуацию": "Open a scenario",
    "Открыть алгоритм": "Open the algorithm",
    "Порядок действий, который": "An action plan that",
    "экономит минуты": "saves minutes",
    "Справочник первой помощи для сотрудников полиции: нормы права, алгоритм по Приложению № 2, методичка, 108 ситуаций с разбором каждого решения — включая цепочки из 3–5 этапов — и рабочие инструменты на выезде.": "A first aid reference for police officers: legal norms, the algorithm under Appendix No. 2, the handbook, 108 scenarios with an explanation of every decision — including chains of 3–5 stages — and practical tools for the field.",
    "ситуаций с разбором": "scenarios explained",
    "проверочных тестов": "self-tests",
    "статей методички": "handbook articles",
    "Оценка обстановки и обеспечение безопасных условий.": "Scene assessment and ensuring safe conditions.",
    "Обзорный осмотр и временная остановка наружного кровотечения.": "Primary survey and temporary control of external bleeding.",
    "Определение признаков жизни: сознания и дыхания.": "Checking vital signs: consciousness and breathing.",
    "Сердечно-легочная реанимация и поддержание проходимости дыхательных путей (подпункты 4.1 и 4.2).": "Cardiopulmonary resuscitation and airway management (clauses 4.1 and 4.2).",
    "Подробный осмотр и опрос пострадавшего.": "Detailed examination and interview of the casualty.",
    "Мероприятия первой помощи по характеру повреждения (подпункты 6.1–6.7).": "First aid measures by type of injury (clauses 6.1–6.7).",
    "Помощь в приеме лекарственных препаратов, назначенных врачом ранее.": "Assistance with taking medicines previously prescribed by a doctor.",
    "Придание и поддержание оптимального положения тела.": "Placing and maintaining the optimal body position.",
    "Вызов скорой медицинской помощи, контроль состояния, психологическая поддержка, перемещение и передача пострадавшего.": "Calling EMS, monitoring, psychological support, moving and handover of the casualty.",
    "Разобрать": "Open",
    "108 ситуаций": "108 scenarios",
    "Все ситуации": "All scenarios",
    "Схема": "Diagram",
    "Пошаговый режим": "Step-by-step",
    "Состояния 6.1–6.7": "States 6.1–6.7",
    "Закрыть": "Close",
    "Текст Перечня мероприятий": "List of measures",
    "Как выполнять": "How to perform",
    "Подпункты": "Sub-items",
    "Пройденный путь": "Completed path",
    "Алгоритм завершен": "Algorithm complete",
    "Действия завершены": "Actions complete",
    "Важно.": "Note.",
    "Метроном сердечно-легочной реанимации": "CPR metronome",
    "Метроном СЛР": "CPR metronome",
    "Таймер жгута": "Tourniquet timer",
    "Чек-лист выезда": "Dispatch checklist",
    "Быстрые шпаргалки": "Quick reference",
    "110 / мин": "110 / min",
    "контроль времени": "time control",
    "Старт": "Start",
    "Начать": "Start",
    "Пауза": "Pause",
    "Сброс": "Reset",
    "Жгут наложен": "Tourniquet applied",
    "Отметить заново": "Mark again",
    "Снять отметки": "Clear marks",
    "надавливаний": "compressions",
    "циклов 30:2": "30:2 cycles",
    "фаза": "phase",
    "Таймер не запущен": "Timer not started",
    "Идёт отсчёт": "Counting",
    "Нажмите «Жгут наложен», чтобы зафиксировать время.": "Press “Tourniquet applied” to record the time.",
    "Учебные инструменты.": "Training tools.",
    "Что инструменты не делают.": "What these tools do not do.",
    "Вопрос": "Question",
    "из": "of",
    "Ответить": "Answer",
    "Дальше": "Next",
    "К списку ситуаций": "Back to scenarios",
    "Показать все варианты": "Show all options",
    "Скрыть варианты": "Hide options",
    "Начать заново": "Restart",
    "Разбор действий": "Actions review",
    "Вся цепочка решений": "Full decision chain",
    "Что произошло бы в каждом случае": "What each choice would lead to",
    "Верное решение": "Correct action",
    "Решение с ошибкой": "Wrong action",
    "Верно": "Correct",
    "Ошибка": "Error",
    "Сознание": "Consciousness",
    "Дыхание": "Breathing",
    "Кровотечение": "Bleeding",
    "Практика": "Practice",
    "Источник": "Source",
    "Этап": "Stage",
    "этап": "stage",
    "этапа": "stages",
    "этапов": "stages",
    "Все уровни": "All levels",
    "Базовый": "Basic",
    "Средний": "Intermediate",
    "Сложный": "Advanced",
    "Все темы": "All topics",
    "По сложности": "By difficulty",
    "По темам": "By topic",
    "Цепочки": "Chains",
    "Поиск по ситуациям": "Search scenarios",
    "Как устроен банк ситуаций": "How the scenario bank works",
    "О разделе": "About this section",
    "Разделы": "Sections",
    "Официальные источники": "Official sources",
    "Информационный материал. Не заменяет обучение.": "Informational material. Not a substitute for training.",
    "Сайт ничего не сохраняет.": "The site saves nothing.",
    "Результат не сохраняется.": "Results are not saved.",
    "Результат не сохраняется": "Results are not saved",
    "Об источниках.": "About the sources.",
    "Как пользоваться схемой.": "How to use the diagram.",
    "Обязанность сотрудника полиции": "Duties of a police officer",
    "Что нужно помнить на выезде": "What to remember on scene",
    "Разделы сайта": "Site sections",
    "Порядок первой помощи: общая последовательность": "First aid sequence",
    "Полные тексты норм о первой помощи, размещенные внутри сайта, с навигацией по статьям и пунктам.": "Full texts of first aid rules, with navigation by articles and clauses.",
    "Кратко о главном": "Key points",
    "Ключевая норма": "Key rule",
    "Источник:": "Source:",
    "Порядок, пп. 1–10": "Procedure, items 1–10",
    "Приложение № 1": "Appendix No. 1",
    "Приложение № 2": "Appendix No. 2",
    "Источники и связанные разделы": "Sources and related sections",
    "После пункта 3 — ветвление по состоянию пострадавшего": "After item 3 — branching by the casualty's condition",
    "Есть сознание и дыхание → пункт 5": "Conscious and breathing → item 5",
    "Нет сознания, нет дыхания → пункт 4.1": "Unconscious, not breathing → item 4.1",
    "Нет сознания, есть дыхание → пункт 4.2": "Unconscious, breathing → item 4.2",
    "При появлении у пострадавшего признаков жизни при проведении реанимации — переход к подпункту 4.2": "If signs of life return during resuscitation — go to sub-item 4.2",
    "Подпункты пункта 6 — карточки состояний": "Sub-items of item 6 — condition cards",
    "Обстановка": "Scene",
    "Статья": "Article",
    "Часть": "Part",
    "Содержание раздела": "Section contents",
    "Поиск по нормативным правовым актам": "Search legal acts",
    "Сбросить": "Clear",
    "Введите минимум два символа": "Type at least two characters",
    "Ничего не найдено": "Nothing found",
    "↑ ↓ — выбор": "↑ ↓ — select",
    "Enter — открыть": "Enter — open",
    "Esc — закрыть": "Esc — close",
    "Раздел, пункт, тема: жгут, судороги, СЛР": "Section, item, topic: tourniquet, seizures, CPR",
    "Выберите один вариант.": "Choose one option.",
    "Выберите один или несколько вариантов.": "Choose one or more options.",
    "Введите ответ: число или слово (фразу).": "Enter the answer: a number or a word (phrase).",
    "Введите ответ": "Enter the answer",
    "Тест": "Test",
    "Начать тест": "Start test",
    "Проверь себя!": "Test yourself!",
    "Кровотечение": "Bleeding",
    "СЛР и АНД": "CPR and AED",
    "Без сознания, дыхание есть": "Unconscious, breathing",
    "Судорожный приступ": "Seizure",
    "Показать ответы": "Show answers",
    "Скрыть ответы": "Hide answers",
    "Попробовать снова": "Try again",
    "Вернуться к списку": "Back to the list",
    "Ваш результат": "Your result",
    "Твой результат": "Your result",
    "Баллов": "Points",
    "Правильно": "Correct",
    "Неверно": "Incorrect",
    "Оценка": "Score",
    "Результат": "Result",
    "Безопасность на месте": "Scene safety",
    "Право и обязанности": "Law and duties",
    "Вызов скорой и передача": "Calling EMS and handover",
    "Реанимация и АНД": "CPR and AED",
    "Удушье и инородное тело": "Choking",
    "Травмы": "Injuries",
    "Ожоги, холод и перегрев": "Burns, cold, heat",
    "Отравления и укусы": "Poisoning and bites",
    "Утопление и острые состояния": "Drowning and acute conditions",
    "Методичка для сотрудников": "Handbook",
    "Статьи методички": "Handbook articles",
    "110 надавливаний в минуту": "110 compressions per minute",
    "Темп 110 надавливаний в минуту — середина рекомендуемого диапазона 100–120.": "Rate 110 compressions per minute — the middle of the recommended 100–120 range.",
    "Ещё": "More",
    "Как пользоваться": "How to use",
    "Глоссарий": "Glossary",
    "Вопросы и ответы": "Questions and answers",
    "Преподавателю": "For teachers",
    "Мой прогресс": "My progress",
    "Обратная связь": "Feedback",
    "О ресурсе": "About",
    "Карта разделов и режимы": "Section map and modes",
    "Термины первой помощи": "First aid terms",
    "Коротко о частом": "Common questions",
    "Планы занятий и печать": "Lesson plans and printing",
    "Баллы и достижения": "Points and achievements",
    "Ошибка, вопрос, отзыв": "Error, question, feedback",
    "Паспорт, ИБ, версии": "Passport, security, versions",
    "Что нового": "What's new"
  };

  var PLACEHOLDERS = {
    "Поиск по ситуациям": "Search scenarios",
    "Раздел, пункт, тема: жгут, судороги, СЛР": "Section, item, topic: tourniquet, seizures, CPR",
    "Введите ответ": "Enter the answer",
    "Поиск по нормативным правовым актам": "Search legal acts",
    "Найти термин, статью, пункт": "Find a term, article, clause"
  };

  var TITLES = {
    "index.html": "First aid — for police officers",
    "npa.html": "Legal acts — First aid",
    "alg.html": "First aid algorithm — First aid",
    "method.html": "Handbook — First aid",
    "tests.html": "Self-test — First aid",
    "scenarios.html": "Scenarios — First aid",
    "tools.html": "Tools — First aid",
    "search.html": "Site search — First aid",
    "guide.html": "How to use — First aid",
    "glossary.html": "Glossary — First aid",
    "faq.html": "Questions and answers — First aid",
    "teachers.html": "For teachers — First aid",
    "progress.html": "My progress — First aid",
    "feedback.html": "Feedback — First aid",
    "about.html": "About — First aid"
  };

  var origText = new WeakMap();
  var origAttr = new WeakMap();
  var origTitle = null;
  var translating = false;
  var AUTO = {};

  function getLang() {
    try {
      return localStorage.getItem(LANG_KEY) === "en" ? "en" : "ru";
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
    var cur = document.documentElement.getAttribute("data-theme");
    var btns = document.querySelectorAll("[data-theme-btn]");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      b.setAttribute("aria-label", cur === "dark" ? "Switch to light theme" : "Switch to dark theme");
      b.innerHTML =
        cur === "dark"
          ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
          : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
  }

  function normalize(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  }

  function lookup(key) {
    if (Object.prototype.hasOwnProperty.call(DICT, key)) return DICT[key];
    if (Object.prototype.hasOwnProperty.call(AUTO, key)) return AUTO[key];
    return null;
  }

  function translateString(raw) {
    var t = normalize(raw);
    if (!t) return raw;
    var hit = lookup(t);
    if (hit !== null) return hit;
    var mpp = /^(Порядок,\s*пп\.\s*[\d–\-]+)\.\s*(.*)$/.exec(t);
    if (mpp) {
      var tpp = lookup(mpp[2]);
      return "Procedure, items " + (mpp[1].match(/[\d–\-]+$/) || [""])[0] + ". " + (tpp !== null ? tpp : mpp[2]);
    }
    // Составные заголовки: "Приложение № 1. Перечень ..."
    var dot = t.indexOf(". ");
    if (dot > 0) {
      var h = t.slice(0, dot);
      var rst = t.slice(dot + 2);
      var hh = lookup(h);
      var rh = lookup(rst);
      if (hh !== null && rh !== null) return hh + ". " + rh;
    }
    // Хлебные крошки: "/ Раздел" (текстовый узел после ссылки)
    if (t.charAt(0) === "/") {
      var rest = normalize(t.slice(1));
      var rh = lookup(rest);
      if (rh !== null) return "/ " + rh;
      var mr = /^Часть\s+(\d+)$/.exec(rest);
      if (mr) return "/ Part " + mr[1];
    }
    // Хлебные крошки: "Главная / Раздел"
    if (t.indexOf(" / ") !== -1) {
      var parts = t.split(" / ");
      var changed = false;
      var mapped = parts.map(function (p) {
        var pp = normalize(p);
        var lh = lookup(pp);
        if (lh !== null) { changed = true; return lh; }
        return p;
      });
      if (changed) return mapped.join(" / ");
    }
    var ms = /^Источник:\s*(.+)$/.exec(t);
    if (ms) {
      var sh = lookup(ms[1]);
      return "Source: " + (sh !== null ? sh : polish(ms[1]));
    }
    // Числовые шаблоны
    var m = /^(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return m[1] + " of " + m[2];
    m = /^Этап\s+(\d+)\s+из\s+(\d+)(.*)$/.exec(t);
    if (m) return "Stage " + m[1] + " of " + m[2] + m[3];
    m = /^Вопросов:\s*(\d+)$/.exec(t);
    if (m) return "Questions: " + m[1];
    m = /^Вопрос\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "Question " + m[1] + " of " + m[2];
    m = /^Выполнено\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "Completed " + m[1] + " of " + m[2];
    m = /^(\d+)\s+(этап|этапа|этапов)$/.exec(t);
    if (m) return m[1] + " stages";
    m = /^Часть\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Part " + m[1] + " · key rule";
    m = /^Часть\s+(\d+)$/.exec(t);
    if (m) return "Part " + m[1];
    // Время жгута
    m = /^Наложен в\s+(\d{1,2}:\d{2})\s*·\s*прошло\s+(.+)$/.exec(t);
    if (m) return "Applied at " + m[1] + " · " + translateDuration(m[2]) + " elapsed";
    m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(t);
    if (m) return m[1] + " h " + m[2] + " min";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " min " + m[2] + " s";
    m = /^(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " s";
    m = /^Пункт\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) { var nt = lookup(m[2]); return "Item " + m[1] + ". " + (nt !== null ? nt : m[2]); }
    m = /^Статья\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) { var st2 = lookup(m[2]); return "Article " + m[1] + ". " + (st2 !== null ? st2 : m[2]); }
    m = /^Статья\s+([\d.]+)$/.exec(t);
    if (m) return "Article " + m[1];
    m = /^(Пункт|Часть)\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return (m[1] === "Часть" ? "Part " : "Clause ") + m[2] + " · key rule";
    m = /^Подпункт\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Sub-item " + m[1] + " · key rule";
    m = /^Пункт\s+([\d.]+)\s+части\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Clause " + m[1] + " of part " + m[2] + " · key rule";
    m = /^Цикл\s+(\d+):\s*(.*)$/.exec(t);
    if (m) { var ct = AUTO[m[2]] || DICT[m[2]]; return "Cycle " + m[1] + ": " + (ct || m[2]); }
    return raw;
  }

  function translateDuration(s) {
    var m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(s);
    if (m) return m[1] + " h " + m[2] + " min";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " min " + m[2] + " s";
    m = /^(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " s";
    return s;
  }

  var TOPIC_WORDS = {
    "кровотечения": "bleeding", "травмы": "injuries", "ожоги": "burns",
    "отравления": "poisoning", "утопление": "drowning", "реанимация": "resuscitation",
    "судороги": "seizures", "удушье": "choking", "ожоги, холод и перегрев": "burns, cold and heat"
  };

  function polish(s) {
    var out = String(s)
      .replace(/приложение\s+№\s*(\d+)\s+к\s+приказу\s+№\s*220н/gi, "Appendix No. $1 to Order No. 220n")
      .replace(/приказу\s+№\s*220н/gi, "Order No. 220n")
      .replace(/Порядка\s+№\s*220н/g, "Procedure No. 220n")
      .replace(/ФЗ-323/g, "Federal Law No. 323-FZ")
      .replace(/ФЗ-3(?![0-9])/g, "Federal Law No. 3-FZ")
      .replace(/СЛР/g, "CPR")
      .replace(/АНД/g, "AED")
      .replace(/НПА/g, "legal acts")
      .replace(/Минздрава/g, "Ministry of Health")
      .replace(/Порядка №/g, "Procedure No.")
      .replace(/\s{2,}/g, " ");
    out = out.replace(/to order No\./g, "to Order No.");
    return out.replace(/\(([^)]+)\)/g, function (m, w) {
      var k = w.toLowerCase().trim();
      return TOPIC_WORDS[k] ? "(" + TOPIC_WORDS[k] + ")" : m;
    });
  }

  function translateNode(node) {
    var raw = node.nodeValue;
    if (!raw || !normalize(raw)) return;
    if (getLang() === "en") {
      if (!origText.has(node)) origText.set(node, raw);
      var out = translateString(raw);
      if (out !== raw) {
        out = polish(out);
        var lead = raw.match(/^\s*/)[0];
        var tail = raw.match(/\s*$/)[0];
        node.nodeValue = lead + out.trim() + tail;
      } else {
        var pol = polish(raw);
        if (pol !== raw) {
          var l2 = raw.match(/^\s*/)[0];
          var t2 = raw.match(/\s*$/)[0];
          node.nodeValue = l2 + pol.trim() + t2;
        }
      }
    } else if (origText.has(node)) {
      node.nodeValue = origText.get(node);
      origText.delete(node);
    }
  }

  function translateAttrs(el) {
    var ph = el.getAttribute && el.getAttribute("placeholder");
    if (ph && getLang() === "en") {
      var store = origAttr.get(el) || {};
      if (!store.ph) store.ph = ph;
      origAttr.set(el, store);
      var phKey = normalize(ph);
      var phOut = PLACEHOLDERS[phKey];
      if (!phOut) { var lh = lookup(phKey); if (lh !== null) phOut = lh; }
      if (phOut) el.setAttribute("placeholder", phOut);
    } else if (ph && getLang() !== "en") {
      var st = origAttr.get(el);
      if (st && st.ph) {
        el.setAttribute("placeholder", st.ph);
        st.ph = null;
        origAttr.set(el, st);
      }
    }
    var aria = el.getAttribute && el.getAttribute("aria-label");
    if (aria && getLang() === "en") {
      var a = normalize(aria);
      var ah = lookup(a);
      if (ah !== null) el.setAttribute("aria-label", ah);
    }
  }

  function walk(node) {
    var child = node.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 3) {
        translateNode(child);
      } else if (child.nodeType === 1) {
        var tag = child.tagName;
        if (tag !== "SCRIPT" && tag !== "STYLE" && tag !== "CODE" && tag !== "PRE" && tag !== "TEXTAREA") {
          translateAttrs(child);
          walk(child);
        }
      }
      child = next;
    }
  }

  function applyTitle() {
    var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (getLang() === "en") {
      if (origTitle === null) origTitle = document.title;
      if (TITLES[file]) document.title = TITLES[file];
    } else if (origTitle !== null) {
      document.title = origTitle;
    }
  }

  function rewriteMedia() {
    var en = getLang() === "en";
    var imgs = document.querySelectorAll("img[src]");
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var cur = img.getAttribute("src") || "";
      if (en) {
        if (cur.indexOf("scenarios/media/") === 0) {
          img.setAttribute("data-orig-src", cur);
          img.setAttribute("src", "en/" + cur);
        }
      } else {
        var orig = img.getAttribute("data-orig-src");
        if (orig) {
          img.setAttribute("src", orig);
          img.removeAttribute("data-orig-src");
        } else if (cur.indexOf("en/scenarios/media/") === 0) {
          img.setAttribute("src", cur.slice(3));
        }
      }
    }
  }

  function applyLang() {
    var lang = getLang();
    document.documentElement.setAttribute("lang", lang);
    translating = true;
    try {
      walk(document.body);
      rewriteMedia();
      applyTitle();
    } finally {
      translating = false;
    }
    var langBtns = document.querySelectorAll("[data-lang-btn]");
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].textContent = lang === "en" ? "РУ" : "EN";
      langBtns[j].setAttribute("title", lang === "en" ? "Русский" : "English");
      langBtns[j].setAttribute("aria-label", lang === "en" ? "Переключить на русский" : "Switch to English");
    }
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

  var transTimer = null;

  function scheduleTranslate() {
    if (transTimer) return;
    transTimer = setTimeout(function () {
      transTimer = null;
      if (getLang() !== "en") return;
      translating = true;
      try {
        walk(document.body);
        rewriteMedia();
        applyTitle();
      } finally {
        translating = false;
      }
    }, 80);
  }

  function loadI18n(done) {
    if (window.PP_I18N && typeof window.PP_I18N === "object") {
      AUTO = window.PP_I18N;
      done();
      return;
    }
    if (typeof fetch !== "function") { done(); return; }
    fetch("js/i18n.json", { cache: "force-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && typeof d === "object") AUTO = d; })
      .catch(function () {})
      .then(done, done);
  }

  function init() {
    ensureControls();
    loadI18n(function () {
      applyLang();
      applyTheme();
    });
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

  window.PP_SETTINGS = { getLang: getLang, getTheme: getTheme, applyLang: applyLang };
})();

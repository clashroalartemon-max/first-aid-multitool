(function () {
  "use strict";

  /* ---------- Индикатор прокрутки ---------- */

  var bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = "<i></i>";
  document.body.appendChild(bar);
  var barFill = bar.firstChild;
  var barFrame = 0;
  var barScrolled = false;

  function updateBar() {
    barFrame = 0;
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    var top = h.scrollTop || document.body.scrollTop;
    barScrolled = top > 0;
    var pct = max > 0 ? top / max : 0;
    barFill.style.width = Math.min(100, Math.max(0, pct * 100)).toFixed(2) + "%";
  }

  function queueBar() {
    if (barFrame) return;
    barFrame = window.requestAnimationFrame(updateBar);
  }
  window.addEventListener("scroll", queueBar, { passive: true });
  // Rotation and resizing can change document length without moving scrollY.
  // Use the existing animation frame, not an extra synchronous layout read.
  window.addEventListener("resize", queueBar, { passive: true });
  // Late catalogues, fonts and expanding sections can change the page length
  // without a scroll or resize event. The fixed progress bar cannot change
  // body height; do not measure again if the reported height is unchanged or
  // the user is still at the top. No polling and no layout read in this callback.
  if (typeof ResizeObserver === "function") {
    try {
      var barBodyHeight = null;
      new ResizeObserver(function (entries) {
        var entry = entries[0];
        if (!entry || entry.contentRect.height === barBodyHeight) return;
        barBodyHeight = entry.contentRect.height;
        if (barScrolled) queueBar();
      }).observe(document.body);
    } catch (error) { /* Scroll and viewport resize remain available. */ }
  }
  updateBar();

  /* ---------- Компактная шапка ---------- */

  var topbar = document.querySelector(".topbar");
  if (topbar) {
    var onScroll = function () {
      document.body.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Static navigation is usable even before the language dictionary loads.
  function localizeAtlas() {
    if (window.PP_KNOWLEDGE_LOCALE) return;
    var lang = window.PP ? PP.getLang() : document.documentElement.lang;
    if (lang !== "en" && lang !== "zh") return;
    document.querySelectorAll("[data-atlas-" + lang + "]").forEach(function (el) {
      var label=el.getAttribute("data-atlas-" + lang);
      // Startup settings may have already localized this exact leaf. Do not
      // replace its text node again or trigger a redundant mutation. Keep the
      // existing replacement for different text or a non-leaf structure.
      if (el.childNodes.length === 1 && el.firstChild.nodeType === 3 && el.firstChild.nodeValue === label) return;
      el.textContent = label;
    });
  }
  localizeAtlas();
  document.addEventListener("DOMContentLoaded", localizeAtlas);
  /* Tactile feedback is delegated so that answers added during a lesson
     behave like controls in the initial document. Never defer the action. */
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  var compactMenu = window.matchMedia("(max-width: 1020px)");
  var menu = document.getElementById("main-nav");
  var menuButton = document.querySelector(".nav-toggle");
  var controls = "button,.btn,.q-opt,.knowledge-tabs a,.tabbar a,.pp-lang-select," +
    "#main-nav>a,#main-nav summary,.learning-hub-links a,.study-links a";
  function motionEnabled() {
    return !reduced.matches && document.documentElement.getAttribute("data-motion") !== "off";
  }
  var pressed, pressTime, releaseTimer;
  function clearPress() {
    clearTimeout(releaseTimer);
    if (pressed) pressed.removeAttribute("data-key-down");
    pressed = null;
  }
  function press(event) {
    if (!motionEnabled() || event.button > 0 || event.isPrimary === false || event.repeat) return;
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    var el = event.target.closest && event.target.closest(controls);
    if (!el || el.matches(":disabled,[aria-disabled=true]")) return;
    clearPress();
    pressed = el;
    pressTime = performance.now();
    pressed.setAttribute("data-key-down", "");
  }
  function release() {
    if (!pressed) return;
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(clearPress, Math.max(0, 115 - (performance.now() - pressTime)));
  }
  document.addEventListener("pointerdown", press, {capture:true, passive:true});
  document.addEventListener("pointerup", release, true);
  document.addEventListener("pointercancel", clearPress, true);
  document.addEventListener("keydown", press, true);
  document.addEventListener("keyup", release, true);
  window.addEventListener("blur", clearPress);

  // Local reflections and tilt. Read the bounds once per pointer entry,
  // then update just one hovered key at most once per animation frame.
  var lit, bounds, lightFrame, lightX, lightY;
  function clearLight() {
    if (!lit) return;
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
    ["--x","--pitch","--roll"].forEach(function (name) { lit.style.removeProperty(name); });
    lit = null;
  }
  function paintLight() {
    lightFrame = 0;
    if (!lit || !bounds.width || !bounds.height) return;
    var x = Math.max(0, Math.min(1, (lightX - bounds.left) / bounds.width));
    var y = Math.max(0, Math.min(1, (lightY - bounds.top) / bounds.height));
    lit.style.setProperty("--x", Math.round(x * 88 + 6) + "%");
    lit.style.setProperty("--pitch", ((.5-y)*10).toFixed(2) + "deg");
    lit.style.setProperty("--roll", ((x-.5)*Math.min(5,1400/bounds.width)).toFixed(2) + "deg");
  }
  document.addEventListener("pointerover", function (event) {
    if (event.pointerType !== "mouse" || !motionEnabled()) return;
    var key = event.target.closest && event.target.closest(controls);
    if (!key || key === lit || key.matches(":disabled,[aria-disabled=true]")) return;
    clearLight();
    lit = key;
    bounds = lit.getBoundingClientRect();
  }, {passive:true});
  document.addEventListener("pointermove", function (event) {
    if (!lit || event.pointerType !== "mouse") return;
    lightX = event.clientX; lightY = event.clientY;
    if (!lightFrame) lightFrame = requestAnimationFrame(paintLight);
  }, {passive:true});
  document.addEventListener("pointerout", function (event) {
    if (lit && !lit.contains(event.relatedTarget)) clearLight();
  }, {passive:true});

  /* A stream leaves the centre of the pressed label, broadens into a
     wave and settles into a rounded rectangle. Use the same sequence of
     cubic segments in each keyframe for native path interpolation. */
  var flows = new Map();
  function stopFlow(panel) {
    var animation = flows.get(panel);
    if (animation) animation.cancel();
    flows.delete(panel);
  }
  function pour(panel, trigger) {
    stopFlow(panel);
    if (!motionEnabled() || !panel.animate || !window.CSS ||
        !CSS.supports("clip-path", 'path("M0 0 H10 V10 Z")') ||
        panel.contains(document.activeElement)) return;
    var box = panel.getBoundingClientRect();
    var w = box.width, h = box.height;
    if (!w || !h) return;
    // Compact submenus start at the text. Top-level menus are connected
    // to the centre of the physical key by a short decorative neck.
    var origin = panel !== menu && compactMenu.matches ? trigger.querySelector("span") : trigger;
    var key = (origin || trigger).getBoundingClientRect();
    var x = Math.max(24, Math.min(w-24, key.left + key.width / 2 - box.left));
    panel.style.setProperty("--mouth", (x * 100 / w).toFixed(2) + "%");

    // Pull the lower edge ahead of the shoulders. The neck initially
    // remains narrow even as the leading edge spreads toward both sides.
    function wave(time, neck, spread, fall, lag, radius) {
      var l = (x - 13) * (1 - neck), r = w - (w - x - 13) * (1 - neck);
      var a = (x - 13) * (1 - spread), b = w - (w - x - 13) * (1 - spread);
      var y = h * fall, lip = (a + b) / 2, side = y * (1 - lag);
      var k = Math.min(radius, side / 2, (b - a) / 3);
      var round = .12 + lag;
      var d = ["M",l+k,0,"H",r-k,"Q",r,0,r,k,
        "C",r,side*.48,b,side*.26,b,side-k,
        "C",b,y,b-(b-lip)*round,y,lip,y,
        "C",a+(lip-a)*round,y,a,y,a,side-k,
        "C",a,side*.26,l,side*.48,l,k,
        "Q",l,0,l+k,0,"Z"];
      return {offset:time, clipPath:'path("' + d.join(" ") + '")'};
    }
    var curve = [
      wave(0,0,0,.002,0,0),
      wave(.12,.015,.04,.09,.38,5),
      wave(.27,.055,.25,.35,.45,9),
      wave(.43,.32,.71,.64,.34,13),
      wave(.60,.84,.97,.89,.23,18),
      wave(.75,1,1,1,.07,18),
      wave(.88,1,1,.985,.025,18),
      wave(1,1,1,1,0,18)
    ];
    var animation = panel.animate(curve, {duration:panel === menu ? 660 : 620, easing:"cubic-bezier(.31,.1,.56,1)"});
    panel.setAttribute("data-flow-path", "");
    flows.set(panel, animation);
    animation.onfinish = function () { if (flows.get(panel) === animation) flows.delete(panel); };
  }
  function cancelEffects() {
    flows.forEach(function (_, panel) { stopFlow(panel); });
    clearLight();
    clearPress();
  }
  window.addEventListener("resize", cancelEffects, {passive:true});
  window.addEventListener("pagehide", cancelEffects);
  if (reduced.addEventListener) reduced.addEventListener("change", cancelEffects);
  if (menu && menuButton && window.MutationObserver) {
    new MutationObserver(cancelEffects).observe(document.documentElement, {attributes:true,attributeFilter:["data-motion"]});
    new MutationObserver(function () {
      if (compactMenu.matches && menu.classList.contains("open")) pour(menu, menuButton);
      else stopFlow(menu);
    }).observe(menu, {attributes:true,attributeFilter:["class"]});
    menu.addEventListener("focusin", function (event) {
      if (event.target.matches(":focus-visible")) cancelEffects();
    });
  }

  var groups = document.querySelectorAll(".atlas-group");
  groups.forEach(function (group, index) {
    var trigger = group.querySelector("summary");
    var panel = group.querySelector("div");
    panel.id = panel.id || "atlas-links-" + index;
    trigger.setAttribute("aria-controls", panel.id);
    var wasOpen = group.open;
    function syncDisclosure() {
      if (wasOpen !== group.open) {
        wasOpen = group.open;
        if (group.open) {
          stopFlow(menu);
          pour(panel, trigger);
        } else stopFlow(panel);
      }
      trigger.setAttribute("aria-expanded", String(group.open));
      // The outgoing panel can remain painted until the transition ends.
      panel.inert = !group.open;
      if (group.open) groups.forEach(function (other) { if (group !== other) other.open = false; });
    }
    syncDisclosure();
    // Native toggle events run in a later task. Keep keyboard navigation
    // available as soon as the browser changes the disclosure's open state.
    if (window.MutationObserver) {
      new MutationObserver(syncDisclosure).observe(group, {attributes:true, attributeFilter:["open"]});
    } else {
      group.addEventListener("toggle", syncDisclosure);
    }
    trigger.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      group.open = true;
      syncDisclosure();
      var links = panel.querySelectorAll("a");
      links[event.key === "ArrowDown" ? 0 : links.length - 1].focus();
    });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && group.open) {
        event.stopPropagation();
        group.open = false;
        trigger.focus({preventScroll: true});
      }
    });
  });
  function closeMenus(event) {
    groups.forEach(function (group) {
      if (group.open && !group.contains(event.target)) group.open = false;
    });
  }
  document.addEventListener("click", closeMenus);
  document.addEventListener("focusin", closeMenus);

  /* ---------- Командная палитра ---------- */

  function pg(ru, en, zh, href) {
    return { ru: ru.split("|"), en: en.split("|"), zh: zh.split("|"), href: href };
  }

  var PAGES = [
    pg("Справочник|указатель каталог","Reference|index catalogue","参考资料|索引","reference.html"),
    pg("Особые условия оказания помощи|отдельный раздел базы знаний","First aid in special conditions|separate knowledge base section","特殊环境下的急救|独立知识库栏目","special-conditions.html"),
    pg("Международные источники|сравнительные рекомендации","International sources|comparison of guidelines","国际资料来源|比较指南","international.html"),
    pg("Задание курсанту|миссия файл","Assignment|mission file","学员任务|任务 文件","learner.html"),
    pg("Главная|справочник обязанности сотрудника", "Home|officer duties reference", "首页|参考资料 警察职责", "index.html"),
    pg("Нормативные правовые акты|статьи законы приказ 220н", "Legal acts|articles laws order 220n", "规范性法律文件|条款 法律 第220n号命令", "npa.html"),
    pg("Алгоритм первой помощи|схема шаги пошаговый режим", "First aid algorithm|scheme steps step-by-step mode", "急救流程|流程图 步骤 分步模式", "alg.html"),
    pg("Методичка|статьи кровотечения слр ожоги", "Study guide|articles bleeding CPR burns", "教学材料|文章 出血 心肺复苏 烧伤", "method.html"),
    pg("Проверь себя|тесты вопросы результат", "Test yourself|tests questions result", "自我检测|测试 问题 结果", "tests.html"),
    pg("Ситуации|сценарии решения разбор", "Scenarios|scenarios decisions review", "情景演练|情景 决策 分析", "scenarios.html"),
    pg("Инструменты|метроном таймер жгута чек-лист", "Tools|metronome tourniquet timer checklist", "工具|节拍器 止血带计时器 清单", "tools.html"),
    pg("Поиск по сайту|найти термин", "Site search|find a term", "站内搜索|查找术语", "search.html"),
    pg("Метроном СЛР|темп 110 компрессии цикл 30:2", "CPR metronome|rate 110 compressions cycle 30:2", "心肺复苏节拍器|频率110 按压 30:2循环", "tools.html#main"),
    pg("Таймер жгута|время наложения кровотечение", "Tourniquet timer|application time bleeding", "止血带计时器|绑扎时间 出血", "tools.html#main"),
    pg("Чек-лист выезда|последовательность мероприятий", "Departure checklist|sequence of actions", "出警清单|措施顺序", "tools.html#main"),
    pg("Как пользоваться|карта разделов режимы горячие клавиши офлайн", "How to use|site map modes hotkeys offline", "使用说明|栏目地图 模式 快捷键 离线", "guide.html"),
    pg("Глоссарий|термины определения первая помощь жгут слр", "Glossary|terms definitions first aid tourniquet CPR", "术语表|术语 定义 急救 止血带 心肺复苏", "glossary.html"),
    pg("Вопросы и ответы|частые вопросы сохранение актуальность норм", "FAQ|common questions saving current rules", "问答|常见问题 保存 规范时效", "faq.html"),
    pg("Преподавателю|планы занятий критерии печать теста с ключом", "For teachers|lesson plans criteria printable test with key", "教师专区|课程计划 评价标准 打印测试含答案", "teachers.html"),
    pg("Мой прогресс|баллы уровни достижения", "My progress|points levels achievements", "我的进度|积分 等级 成就", "progress.html"),
    pg("Обратная связь|ошибка предложение вопрос отзыв", "Feedback|error suggestion question review", "反馈|错误 建议 问题 评价", "feedback.html"),
    pg("О ресурсе|паспорт ресурса безопасность версии", "About|resource passport security versions", "关于本站|资源说明 安全 版本", "about.html")

  ];

  var index = null;
  var indexLexemes = new WeakMap();
  var indexIncomplete = false;
  var loading = null;
  var indexGeneration = 0;

  function uiLabel(ru, en, zh) {
    var l = window.PP && PP.getLang ? PP.getLang() : "ru";
    return l === "zh" ? zh : l === "en" ? en : ru;
  }

  function loadKnowledgeItems(file, field, href, keywords, load, markIncomplete) {
    return load(file).then(function (data) {
      var rows = data && data[field];
      if (!Array.isArray(rows)) markIncomplete();
      return (Array.isArray(rows) ? rows : []).filter(function (row) {
        return row && typeof row.title === "string" && typeof row.id === "string" && row.id;
      }).map(function (row) {
        return { title: row.title, text: keywords(row), href: href + encodeURIComponent(row.id) };
      });
    }).catch(function () { markIncomplete(); return []; });
  }

  function buildIndex() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    var generation = indexGeneration;
    var incomplete=false;
    function markIncomplete(){incomplete=true;}
    function load(file) {
      return PP.loadPaletteJson(file,lang).then(function (result) {
        if (!result.complete) markIncomplete();
        return result.data;
      }).catch(function () { markIncomplete(); return null; });
    }
    function rows(data,key) {
      if (!data || !Array.isArray(data[key])) { markIncomplete(); return []; }
      return data[key];
    }
    var items = PAGES.map(function (p) {
      var pair = p[lang] || p.ru;
      return { title: pair[0], text: pair[1], href: p.href };
    });

    var established = Promise.all([
      load("data/npa-list.json"),
      load("data/method-index.json"),
      load("tests/index.json"),
      load("scenarios/index.json"),
      load("data/algorithm.json")
    ])
      .then(function (res) {
        rows(res[0],"items").forEach(function (d) {
          items.push({
            title: d.short || d.title,
            text: d.title + " " + (d.short || ""),
            href: "npa.html#" + (d.file.indexOf("220n") !== -1 ? "prikaz-220n" : d.file.indexOf("police") !== -1 ? "fz-3" : "fz-323")
          });
        });
        rows(res[1],"articles").forEach(function (a) {
          items.push({ title: a.title, text: a.lead || "", href: "method.html#" + a.id });
        });
        rows(res[2],"tests").forEach(function (t) {
          items.push({ title: uiLabel("Тест: ", "Test: ", "测试：") + t.title, text: t.description || "", href: "tests.html" });
        });
        rows(res[3],"items").forEach(function (s) {
          items.push({ title: uiLabel("Ситуация: ", "Scenario: ", "情景：") + s.title, text: s.description || "", href: "scenarios.html?case=" + encodeURIComponent(s.id) });
        });
        rows(res[4],"nodes").forEach(function (n) {
          items.push({
            title: uiLabel("Пункт ", "Item ", "第 ") + n.num + uiLabel("", "", " 项") + ". " + n.short,
            text: (n.how || []).join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        return items;
      })
      .catch(function () { markIncomplete(); return items; });

    loading = Promise.all([
      established,
      loadKnowledgeItems("data/special-conditions.json", "tracks", "special-conditions.html#track-", function (track) {
        return [track.description, track.audience].concat(track.topics || []).join(" ");
      },load,markIncomplete),
      loadKnowledgeItems("data/international-sources.json", "sources", "international.html#source-", function (source) {
        return [source.organization, source.scope, source.region].join(" ");
      },load,markIncomplete)
    ]).then(function (groups) {
      if (generation !== indexGeneration) return false;
      index = groups[0].concat(groups[1], groups[2]);
      indexLexemes = new WeakMap();
      indexIncomplete=incomplete;
      return true;
    });

    return loading;
  }

  var overlay = document.createElement("div");
  overlay.className = "cmdk";
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Быстрый переход">' +
    '<input id="cmdk-input" type="search" autocomplete="off" placeholder="Раздел, пункт, тема: жгут, судороги, СЛР" aria-controls="cmdk-list">' +
    '<div id="cmdk-status" role="status" aria-live="polite" aria-atomic="true" translate="no"></div>' +
    '<ul id="cmdk-list" role="listbox" aria-label="Результаты"></ul>' +
    '<div class="cmdk-foot"><span>↑ ↓ — выбор</span><span>Enter — открыть</span><span>Esc — закрыть</span></div>' +
    "</div>";
  document.body.appendChild(overlay);

  var input = overlay.querySelector("#cmdk-input");
  var list = overlay.querySelector("#cmdk-list");
  var status = overlay.querySelector("#cmdk-status");
  var palettePending = null;
  var current = -1;
  var results = [];

  function norm(s) {
    return PP.normalizeText(s);
  }

  function clearPaletteLoading() {
    list.removeAttribute("aria-busy");
    status.textContent = "";
    status.className = "";
  }

  function showPaletteIncomplete() {
    if (!indexIncomplete) return;
    status.className="cmdk-empty";
    var message=uiLabel("Часть материалов недоступна. Закройте и откройте поиск, чтобы повторить.", "Some materials are unavailable. Close and reopen search to retry.", "部分资料暂不可用。关闭并重新打开搜索即可重试。");
    if (status.textContent !== message) status.textContent=message;
  }

  function showPaletteLoading() {
    results = [];
    current = -1;
    input.removeAttribute("aria-activedescendant");
    if (list.firstChild) list.replaceChildren();
    list.setAttribute("aria-busy", "true");
    status.className = "cmdk-empty";
    var message = uiLabel("Загрузка поиска…", "Loading search…", "正在加载搜索目录…");
    if (status.textContent !== message) status.textContent = message;
  }

  // One handler per index request, even if the user types, closes and
  // reopens the palette while the signed search data is still loading.
  function queuePaletteIndex() {
    var pending = buildIndex();
    if (palettePending === pending) return;
    palettePending = pending;
    pending.then(function (ready) {
      if (palettePending !== pending) return;
      palettePending = null;
      if (ready && !overlay.hidden && norm(input.value).length >= 2) renderResults(input.value);
    });
  }

  function renderPaletteInput() {
    var value = input.value.slice(0,120);
    if (index || norm(value).length < 2) renderResults(value);
    else showPaletteLoading();
    if (!index) queuePaletteIndex();
  }

  function renderResults(q) {
    var query = norm(q);
    // Keep an identical partial-index announcement stable during typing.
    if (indexIncomplete && query.length >= 2) list.removeAttribute("aria-busy");
    else clearPaletteLoading();
    if (query.length < 2) {
      results = [];
      list.innerHTML = '<li class="cmdk-empty">' +
        uiLabel("Введите минимум два символа", "Type at least two characters", "输入至少两个字符") + '</li>';
      input.removeAttribute("aria-activedescendant");
      current = -1;
      return;
    }
    var scored = [];
    (index || []).forEach(function (item) {
      // Index records are immutable until the next locale/retry build. Reuse
      // only their deterministic normalization, not searches, scores or results.
      var cached=indexLexemes.get(item);
      if (!cached) {
        cached={title:norm(item.title),body:norm(item.text)};
        indexLexemes.set(item,cached);
      }
      var t=cached.title, body=cached.body;
      var score = -1;
      if (t.indexOf(query) === 0) score = 0;
      else if (t.indexOf(query) !== -1) score = 1;
      else if (body.indexOf(query) !== -1) score = 2;
      if (score >= 0) scored.push({ item: item, score: score });
    });
    scored.sort(function (a, b) {
      return a.score - b.score;
    });
    results = scored.slice(0, 8).map(function (s) {
      return s.item;
    });
    if (!results.length) {
      list.innerHTML = '<li class="cmdk-empty">' +
        (indexIncomplete ? uiLabel("В доступных разделах совпадений пока нет", "No matches in the available materials", "当前可用资料中没有匹配项") : uiLabel("Ничего не найдено", "No matches found", "未找到匹配结果")) + '</li>';
      showPaletteIncomplete();
      input.removeAttribute("aria-activedescendant");
      current = -1;
      return;
    }
    list.innerHTML = results
      .map(function (r, i) {
        return (
          '<li role="option" id="cmdk-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
          '<span class="cmdk-title">' + PP.escapeHtml(r.title) + "</span>" +
          (r.text ? '<span class="cmdk-text">' + PP.escapeHtml(r.text) + "</span>" : "") +
          "</li>"
        );
      })
      .join("");
    current = 0;
    select(0);
    showPaletteIncomplete();
  }

  function select(i) {
    var nodes = list.querySelectorAll("li[data-i]");
    if (!nodes.length) return;
    current = (i + nodes.length) % nodes.length;
    Array.prototype.forEach.call(nodes, function (n, k) {
      n.setAttribute("aria-selected", k === current ? "true" : "false");
      n.classList.toggle("is-active", k === current);
    });
    input.setAttribute("aria-activedescendant", "cmdk-opt-" + current);
    var active = nodes[current];
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }

  var lastFocus;
  function appearanceOpen() {
    return !!document.querySelector(".pp-style-modal:not([hidden])");
  }

  function open() {
    // Neither Appearance nor an open native dialog may compete with the
    // palette for focus, Tab, Escape or background scroll locking.
    if (!overlay.hidden || appearanceOpen() || document.querySelector("dialog[open]")) return;
    var menuButton = document.querySelector('.nav-toggle[aria-expanded="true"]');
    if (menuButton) menuButton.click();
    lastFocus = menuButton || document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("cmdk-open");
    input.value = "";
    // Retry only on an explicit reopen, not on every keystroke. Successful
    // source promises remain cached by the shared loader; failed ones can retry.
    if (indexIncomplete) { index = loading = null; indexLexemes = new WeakMap(); indexIncomplete=false; }
    renderPaletteInput();
    input.focus();
  }

  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    clearPaletteLoading();
    document.body.classList.remove("cmdk-open");
    if (lastFocus && lastFocus !== document.body && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    // Ctrl+K may have been invoked from the non-focusable body. Merely
    // hiding the focused search input can leave the sequential focus start
    // inside the hidden dialog. Briefly make body a programmatic focus target
    // and restore its original tabindex so native Tab begins normally.
    if (!lastFocus || lastFocus === document.body || document.activeElement !== lastFocus) {
      var body = document.body;
      var previousTabindex = body.getAttribute("tabindex");
      body.setAttribute("tabindex", "-1");
      body.focus({ preventScroll: true });
      if (previousTabindex === null) body.removeAttribute("tabindex");
      else body.setAttribute("tabindex", previousTabindex);
    }
    lastFocus = null;
  }

  // Results use the input's aria-activedescendant and Up/Down keys. The
  // input is the only ordinary tab stop in this modal; both directions
  // must remain there instead of escaping to the obscured document.
  function lockPaletteKeys(event) {
    if (overlay.hidden || appearanceOpen()) return;
    if (event.key === "Tab") {
      event.preventDefault();
      input.focus({ preventScroll: true });
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    }
  }

  document.addEventListener("keydown", lockPaletteKeys, true);
  document.addEventListener("focusin", function (event) {
    if (!overlay.hidden && !appearanceOpen() && !overlay.contains(event.target)) {
      input.focus({ preventScroll: true });
    }
  }, true);

  function go(i) {
    var r = results[i];
    if (!r || typeof r.href !== "string") return;
    // The command index is loaded from JSON; only allow same-origin navigation.
    var link = document.createElement("a");
    link.href = r.href;
    if (link.protocol !== "http:" && link.protocol !== "https:") return;
    if (link.origin !== location.origin) return;
    close();
    location.href = link.href;
  }

  // Keep command-palette filtering bounded on low-powered devices.
  input.maxLength = 120;
  input.addEventListener("input", renderPaletteInput);

  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      select(current + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      select(current - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(current);
    }
  });

  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) close();
    var li = e.target.closest("li[data-i]");
    if (li) go(Number(li.getAttribute("data-i")));
  });

  document.addEventListener("keydown", function (e) {
    var isK = (e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K");
    if (isK) {
      e.preventDefault();
      if (overlay.hidden) open();
      else close();
      return;
    }
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    var typing = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement.isContentEditable;
    if (e.key === "/" && !typing && overlay.hidden) {
      e.preventDefault();
      open();
    }
  });

  /* ---------- Нижняя панель разделов на узких экранах ---------- */

  // CSS handles rotation and resizing, including wide-to-narrow transitions.
  {
    var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    var tabs = [
      { href: "index.html", label: uiLabel("Главная", "Home", "首页"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>' },
      { href: "scenarios.html", label: uiLabel("Практика", "Practice", "练习"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>' },
      { href: "search.html", label: uiLabel("Поиск", "Search", "搜索"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>' },
      { href: "progress.html", label: uiLabel("Профиль", "Profile", "个人"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>' }
    ];
    var bar2 = document.createElement("nav");
    bar2.className = "tabbar";
    bar2.setAttribute("aria-label", "Разделы сайта");
    bar2.innerHTML = tabs
        .map(function (t) {
          var on = t.href === here;
          return (
            '<a href="' + t.href + '" class="' + (on ? "is-current" : "") + '"' +
            (on ? ' aria-current="page"' : "") + ">" +
            (on ? '<i class="pp-tab-indicator" aria-hidden="true"></i>' : "") + t.icon + "<span>" + t.label + "</span></a>"
          );
        })
        .join("");
    document.body.appendChild(bar2);
    // Reserve the actually rendered bottom navigation, including enlarged
    // text and safe-area insets. The reservation never changes the bar size.
    var tabbarHeight = -1;
    var measureTabbar = function () {
      var height = Math.ceil(bar2.getBoundingClientRect().height);
      if (height === tabbarHeight) return;
      tabbarHeight = height;
      document.documentElement.style.setProperty("--pp-tabbar-height", height + "px");
    };
    measureTabbar();
    if (typeof ResizeObserver === "function") {
      try {
        var tabbarObserver = new ResizeObserver(measureTabbar);
        try { tabbarObserver.observe(bar2, { box: "border-box" }); }
        catch (error) { tabbarObserver.observe(bar2); }
      } catch (error) { /* Ordinary resize/font readiness covers older engines. */ }
    }
    // Also cover font readiness and ordinary viewport changes in browsers
    // without ResizeObserver. No forced scroll or periodic polling.
    window.addEventListener("resize", measureTabbar, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureTabbar);
  }

  if (window.PP_KNOWLEDGE_LOCALE) {
    function translatePalette() {
      overlay.firstElementChild.setAttribute("aria-label", uiLabel("Быстрый переход", "Quick navigation", "快速导航"));
      input.placeholder = uiLabel("Раздел, пункт, тема: жгут, судороги, СЛР",
        "Section, item, topic: tourniquet, seizures, CPR", "栏目、条目、主题：止血带、抽搐、心肺复苏");
      list.setAttribute("aria-label", uiLabel("Результаты", "Results", "结果"));
      var hints = overlay.querySelectorAll(".cmdk-foot span");
      hints[0].textContent = uiLabel("↑ ↓ — выбор", "↑ ↓ — select", "↑ ↓ — 选择");
      hints[1].textContent = uiLabel("Enter — открыть", "Enter — open", "Enter — 打开");
      hints[2].textContent = uiLabel("Esc — закрыть", "Esc — close", "Esc — 关闭");
      bar2.setAttribute("aria-label", uiLabel("Разделы сайта", "Site sections", "网站栏目"));
      var links = bar2.querySelectorAll("a > span");
      links[0].textContent = uiLabel("Главная", "Home", "首页");
      links[1].textContent = uiLabel("Практика", "Practice", "练习");
      links[2].textContent = uiLabel("Поиск", "Search", "搜索");
      links[3].textContent = uiLabel("Профиль", "Profile", "个人");
      measureTabbar();
    }
    translatePalette();
    document.addEventListener("pp:knowledge-locale", function () {
      indexGeneration++;
      index = loading = null;
      indexLexemes = new WeakMap();
      indexIncomplete=false;
      translatePalette();
      list.replaceChildren();
      input.removeAttribute("aria-activedescendant");
      current = -1;
      results = [];
      clearPaletteLoading();
      if (overlay.hidden) return;
      renderPaletteInput();
    });
  }

  /* Кнопка «Поиск» в шапке открывает палитру вместо перехода на страницу поиска */
  var coverSearch = document.querySelector(".atlas-search");
  if (coverSearch) coverSearch.addEventListener("click", open);
  var jumpWrap = document.querySelector(".search-jump");
  if (jumpWrap) {
    var btn = jumpWrap.querySelector("button");
    if (btn) {
      btn.removeAttribute("onclick");
      btn.setAttribute("aria-keyshortcuts", "Control+K");
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        open();
      });
    }
  }
})();

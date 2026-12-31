(function () {
  "use strict";

  var DATA_BASE = "data/";

  var cache = {};

  function resolveUrl(path) {
    return new URL(path, document.baseURI).href;
  }

  // Only the two raw, immutable teacher-page indexes are shared across
  // the strict-root builders and the ordinary locale-aware loader. Keep
  // distinct URLs, the signed verifier, and an unread Response per document.
  var teacherIndexResponses = Object.create(null);
  function teacherIndexEligible(path) {
    return (path === "scenarios/index.json" || path === "tests/index.json") &&
      document.body && document.body.dataset.page === "teachers" &&
      location.pathname.split("/").pop() === "teachers.html" && !isBundledPage() &&
      resolveUrl(path) === new URL(path, location.href).href;
  }
  function loadTeacherIndexResponse(path) {
    if (!teacherIndexEligible(path)) return window.PP_TRUST.data(path);
    var url = resolveUrl(path);
    var existing = teacherIndexResponses[url];
    if (existing) {
      // A caller which would otherwise have made an independent request
      // may do so after the shared first attempt fails. The original owner
      // still receives its actual failure; never substitute another success.
      return existing.then(function (response) { return response.clone(); }, function () {
        return window.PP_TRUST.data(url);
      });
    }
    var pending = window.PP_TRUST.data(url);
    teacherIndexResponses[url] = pending;
    pending.catch(function () {
      if (teacherIndexResponses[url] === pending) delete teacherIndexResponses[url];
    });
    return pending.then(function (response) { return response.clone(); });
  }

  function fetchText(path) {
    var resource = resolveUrl(path);
    var request = teacherIndexEligible(path) ? loadTeacherIndexResponse(path) : window.PP_TRUST.data(resource);
    return request.then(function (r) {
      if (!r.ok) throw new Error("Не удалось загрузить " + path + " (код " + r.status + ")");
      return r.text();
    });
  }

  function embedded(path) {
    var map = window.PP_EMBEDDED;
    if (!map || !Object.prototype.hasOwnProperty.call(map, path)) return null;
    return map[path];
  }

  // Preserve the source records for reviewers. Apply the same restrictions to
  // embedded Android data, direct navigation, both search indexes and print.
  function reviewView(path, data) {
    var lang = path.split("/")[0];
    var file = path.replace(/^(en|zh)\//, "");
    function label(ru, en, zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
    var pending = label("Идёт экспертная проверка. Практические указания временно скрыты.",
      "Expert review pending. Practical instructions temporarily withheld.",
      "正在等待专家审核。实操说明暂时隐藏。");
    var oral = "MED-CLIN-001 · " + label("Отравление через рот", "Oral poisoning", "经口中毒") + ". " + pending;
    var bite = "MED-CLIN-002 · " + label("Укус змеи", "Snakebite", "蛇咬伤") + ". " + pending;
    var cpr = "MED-CLIN-003 · " + label("Критерии начала СЛР уточняются. Обсудите с преподавателем.",
      "CPR criteria under review. Discuss with your instructor.", "心肺复苏启动标准正在审核，请咨询教师。");
    if (file === "data/algorithm.json") {
      data.nodes.forEach(function (node) {
        if (node.id === "6.2") node.how = [oral];
        if (node.id === "6.3") node.how[3] = bite;
        if (node.id === "4.1") node.how.unshift(cpr);
      });
    } else if (file === "data/method/m10-otravleniya.json") {
      data.sections[1] = { heading: data.sections[1].heading, paras: [oral] };
      data.sections[3].list[1] = bite;
    } else if (file === "data/method/m04-slr.json") {
      data.sections[0].paras[0] = cpr;
    } else if (file === "tests/test-04-krovotecheniya.json") {
      data.questions.forEach(function (q) {
        if (q.id === "q10") q.text = label("Только знание текста п. 6.2. Практическое применение на экспертизе.",
          "Recall of clause 6.2 only. Practical use under review.", "仅考查第6.2条原文。实际应用正在审核。") + " " + q.text;
      });
    }
    return data;
  }

  function loadJsonRaw(path) {
    if (cache[path]) return cache[path];
    var own = embedded(path);
    var p = own
      ? Promise.resolve(JSON.parse(JSON.stringify(own)))
      : fetchText(path).then(function (t) {
          return JSON.parse(t);
        });
    p = p.then(function (data) { return reviewView(path, data); });
    cache[path] = p;
    // Do not permanently cache a failed request: transient network/server errors
    // must be retryable when the user opens the section again.
    p.catch(function () {
      if (cache[path] === p) delete cache[path];
    });
    return p;
  }

  function loadKnowledgeJson(path, lang) {
    if ((path !== "data/international-sources.json" && path !== "data/special-conditions.json") ||
        (lang !== "ru" && lang !== "en" && lang !== "zh")) {
      return Promise.reject(new Error("Unsupported catalogue or language"));
    }
    return loadJsonRaw(lang === "ru" ? path : lang + "/" + path);
  }

  function isBundledPage() {
    return Boolean(window.PP_EMBEDDED) || location.pathname.startsWith("/assets/www/");
  }

  function loadReferenceJson(path) {
    if (path !== "data/method-index.json" && path !== "data/glossary.json" &&
        path !== "scenarios/bank.json" && path !== "data/medical-review.json") {
      return Promise.reject(new Error("Unsupported reference asset"));
    }
    return loadWebLocalizedJson(path);
  }

  function loadWebLocalizedJson(path) {
    if (isBundledPage()) return loadJson(path);
    var lang = currentLang();
    return loadJsonRaw(lang === "ru" ? path : lang + "/" + path);
  }

  // The navigation shell starts before the deferred catalogue. A failed
  // request can be evicted from the shared cache before the catalogue runs.
  // Hand the first outcome to that screen exactly once, including failures.
  var initialBank = null;
  function loadScenarioBankJson() {
    var first = initialBank;
    initialBank = null;
    if (first && first.lang === currentLang() && !isBundledPage()) return first.request;
    return loadWebLocalizedJson("scenarios/bank.json");
  }

  function loadReferenceReleaseJson() {
    var path = "data/reference-release.json";
    return isBundledPage() ? loadJson(path) : loadJsonRaw(path);
  }

  function loadJson(path) {
    var lang = currentLang();
    if (lang !== "ru" && path.indexOf(lang + "/") !== 0) {
      var localized = loadJsonRaw(lang + "/" + path);
      if (path === "data/special-conditions.json" || path === "data/international-sources.json") {
        return localized;
      }
      return localized.catch(function () {
        return loadJsonRaw(path);
      });
    }
    return loadJsonRaw(path);
  }

  // Only the command palette needs to distinguish a complete localized
  // index from a temporary fallback. Keep the existing signed/raw parser,
  // review filters and language fallback contract; never accept arbitrary paths.
  function loadPaletteJson(path, lang) {
    var allowed=["data/npa-list.json","data/method-index.json","tests/index.json","scenarios/index.json","data/algorithm.json","data/special-conditions.json","data/international-sources.json"];
    if (allowed.indexOf(path) === -1 || ["ru","en","zh"].indexOf(lang) === -1) return Promise.reject(new Error("Unsupported palette catalogue or language"));
    return loadJsonRaw(lang === "ru" ? path : lang + "/" + path).then(function (data) {
      return { data:data, complete:true };
    }).catch(function (error) {
      if (lang === "ru" || path === "data/special-conditions.json" || path === "data/international-sources.json") throw error;
      return loadJsonRaw(path).then(function(data){return {data:data, complete:false};});
    });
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


  function highlightHtml(text, query) {
    var raw = String(text == null ? "" : text);
    var normalizedQuery = normalizeText(query);
    if (!normalizedQuery) return escapeHtml(raw);

    // Keep an index map so HTML escaping and collapsed whitespace cannot
    // shift the match positions in the original text.
    var normalized = "";
    var positions = [];
    var inSpace = true;
    for (var i = 0; i < raw.length; i++) {
      var ch = raw.charAt(i).toLowerCase().replace(/ё/g, "е");
      if (/\s/.test(ch)) {
        if (!inSpace) {
          normalized += " ";
          positions.push(i);
        }
        inSpace = true;
      } else {
        for (var j = 0; j < ch.length; j++) {
          normalized += ch.charAt(j);
          positions.push(i);
        }
        inSpace = false;
      }
    }
    if (normalized.charAt(normalized.length - 1) === " ") {
      normalized = normalized.slice(0, -1);
      positions.pop();
    }

    var html = "";
    var rawCursor = 0;
    var searchFrom = 0;
    var match;
    while ((match = normalized.indexOf(normalizedQuery, searchFrom)) !== -1) {
      var start = positions[match];
      var end = positions[match + normalizedQuery.length - 1] + 1;
      if (start >= rawCursor) {
        html += escapeHtml(raw.slice(rawCursor, start));
        html += "<mark>" + escapeHtml(raw.slice(start, end)) + "</mark>";
        rawCursor = end;
      }
      searchFrom = match + normalizedQuery.length;
    }
    return html + escapeHtml(raw.slice(rawCursor));
  }

  function query(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    if (!m) return "";
    var value = m[1].replace(/\+/g, " ");
    // A malformed percent-encoding in the URL must not break page startup.
    try {
      return decodeURIComponent(value);
    } catch (e) {
      return value;
    }
  }

  function initialLang() {
    try {
      var v = localStorage.getItem("pp-lang");
      return v === "en" || v === "zh" ? v : "ru";
    } catch (e) {
      return "ru";
    }
  }
  // Settings owns the document locale; the fallback keeps standalone/common
  // consumers consistent for their document as well.
  var fallbackLang = window.PP_SETTINGS && window.PP_SETTINGS.getLang
    ? window.PP_SETTINGS.getLang() : initialLang();
  function currentLang() {
    return window.PP_SETTINGS && window.PP_SETTINGS.getLang
      ? window.PP_SETTINGS.getLang() : fallbackLang;
  }

  function tr(ru, en) {
    var lang = currentLang();
    if (lang === "en") return en != null ? en : ru;
    if (lang === "zh" && window.PP_SETTINGS && window.PP_SETTINGS.translate) {
      var zh = window.PP_SETTINGS.translate(ru);
      if (zh && zh !== ru) return zh;
      return en != null ? en : ru;
    }
    return ru;
  }

  function renderError(el, err) {
    var lang = currentLang();
    var title = lang === "en" ? "Failed to load data." : lang === "zh" ? "无法加载数据。" : "Не удалось загрузить данные.";
    var hint;
    if (location.protocol === "file:") {
      hint = lang === "en"
        ? "The site is open via file://. The browser blocks reading local JSON files. Start a local server or host the site on a static server. See README.md for instructions."
        : lang === "zh"
          ? "网站通过 file:// 打开，浏览器禁止读取本地 JSON 文件。请通过本地服务器打开，或将网站部署到静态托管。说明见 README.md。"
          : "Сайт открыт по протоколу file://. Браузер запрещает странице читать локальные JSON-файлы. Запустите сайт через локальный сервер или разместите его на статическом хостинге. Инструкция — в файле README.md.";
    } else {
      hint = lang === "en"
        ? "Check that the file exists and is available to the server."
        : lang === "zh"
          ? "请检查文件是否存在且服务器可以访问。"
          : "Проверьте, что файл находится на месте и доступен серверу.";
    }
    var raw = err && err.message ? err.message : String(err || "");
    var detail = raw;
    if (/failed to fetch|networkerror|load failed|internet_disconnected/i.test(raw)) {
      detail = lang === "en"
        ? "The file could not be loaded. If the offline copy is still being prepared, wait until the first visit finishes and try again."
        : lang === "zh"
          ? "无法加载文件。如果离线副本仍在准备，请等待首次访问完成后再试。"
          : "Не удалось загрузить файл. Если офлайн-копия ещё готовится, дождитесь окончания первого открытия и повторите попытку.";
    }
    el.innerHTML =
      '<div class="notice danger"><strong>' + escapeHtml(title) + "</strong><p>" +
      escapeHtml(detail) +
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
    loadTeacherIndexResponse: loadTeacherIndexResponse,
    loadPaletteJson: loadPaletteJson,
    loadKnowledgeJson: loadKnowledgeJson,
    loadReferenceJson: loadReferenceJson,
    loadScenarioBankJson: loadScenarioBankJson,
    loadReferenceReleaseJson: loadReferenceReleaseJson,
    fetchText: fetchText,
    escapeHtml: escapeHtml,
    normalizeText: normalizeText,
    highlightHtml: highlightHtml,
    query: query,
    getLang: currentLang,
    t: tr,
    renderError: renderError,
    scrollToTop: scrollToTop
  };

  document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.getElementById("main-nav");
    if (toggle && nav) {
      var backdrop = document.createElement("div");
      backdrop.className = "nav-backdrop";
      backdrop.setAttribute("aria-hidden", "true");
      document.body.appendChild(backdrop);

      var compact = window.matchMedia("(max-width: 1020px)");
      nav.inert = compact.matches;
      var setNav = function (open) {
        nav.inert = !open && compact.matches;
        if (!open) nav.querySelectorAll("details[open]").forEach(function (group) { group.open = false; });
        nav.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.classList.toggle("nav-open", open);
        backdrop.classList.toggle("show", open);
        if (open && window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
          var first = nav.querySelector("a");
          if (first) setTimeout(function () {
            if (nav.classList.contains("open") && document.activeElement === toggle) {
              first.focus({ preventScroll: true });
            }
          }, 60);
        }
      };

      toggle.addEventListener("click", function () {
        setNav(!nav.classList.contains("open"));
      });
      function dismissOutside(event) {
        if (!nav.classList.contains("open") || nav.contains(event.target) || toggle.contains(event.target)) return;
        setNav(false);
        if (event.target === backdrop) toggle.focus({preventScroll: true});
      }
      document.addEventListener("click", dismissOutside);
      document.addEventListener("focusin", dismissOutside);
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("open")) {
          setNav(false);
          toggle.focus({ preventScroll: true });
        }
      });
      nav.addEventListener("click", function (e) {
        if (e.target.tagName === "A" && window.innerWidth <= 1020) {
          setNav(false);
        }
      });
      function switchLayout() {
        var restore = compact.matches && nav.contains(document.activeElement);
        setNav(false);
        if (restore) toggle.focus({preventScroll: true});
      }
      if (compact.addEventListener) compact.addEventListener("change", switchLayout);
      else compact.addListener(switchLayout);
    }

    var toTop = document.getElementById("to-top");
    if (toTop) {
      window.addEventListener("scroll", function () {
        toTop.classList.toggle("show", window.scrollY > 420);
      });
      toTop.addEventListener("click", function (event) {
        // Keyboard/assistive activation must land on a visible start control
        // before scrolling hides the focused button. Pointer behavior stays.
        if (event.detail === 0 && document.activeElement === toTop) {
          var start = document.querySelector(".topbar .brand");
          if (start) start.focus({ preventScroll: true });
        }
        window.scrollTo({ top: 0, behavior: "auto" });
      });
    }
  });

  // The page consumes the same verified promise; keep bundled loading unchanged.
  if (document.body && document.body.dataset && !isBundledPage()) {
    if (document.body.dataset.page === "scenarios") {
      initialBank = {lang:currentLang(), request:loadScenarioBankJson()};
      initialBank.request.catch(function () {});
    } else if (document.body.dataset.page === "reference") {
      loadReferenceJson("scenarios/bank.json").catch(function () {});
    }
  }
})();

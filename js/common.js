(function () {
  "use strict";

  var DATA_BASE = "data/";

  var cache = {};

  function resolveUrl(path) {
    return new URL(path, document.baseURI).href;
  }

  function fetchText(path) {
    var resource = resolveUrl(path);
    var request = window.PP_TRUST.data(resource);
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

  // Keep the source text separate from the review notice. Never overwrite an
  // emergency call, a CPR criterion or a warning based on its array offset.
  function reviewView(path, data) {
    const file = path.replace(/^(en|zh)\//, "");
    const pending = path.startsWith("en/") ? "Clinical and legal review pending. In an emergency call the local emergency number (112 in Russia) and follow dispatcher instructions."
      : path.startsWith("zh/") ? "尚待临床与法律审核。紧急时请拨打当地急救电话（俄罗斯为112），遵循调度员指示。"
      : "Требуется клиническая и правовая проверка. В экстренной ситуации звоните 112 и следуйте указаниям диспетчера.";
    const notice = id => "MED-CLIN-" + id + " · " + pending;
    if (file === "data/algorithm.json") {
      const flags = {"6.1":"008","6.2":"001","6.3":"002"};
      for (const node of data.nodes) {
        if (Object.hasOwn(flags, node.id)) node.how.unshift(notice(flags[node.id]));
      }
    } else if (file === "data/method/m10-otravleniya.json") {
      data.sections[1].list.unshift(notice("001"));
      data.sections[3].list.unshift(notice("002"));
    } else if (file === "data/method/m11-travmy.json") {
      data.sections[2].list.unshift(notice("008"));
    } else if (file === "tests/test-04-krovotecheniya.json") {
      for (const q of data.questions) {
        if (q.id === "q10" || q.id === "q13") q.text = notice(q.id === "q10" ? "001" : "008") + " " + q.text;
      }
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

  function loadJson(path) {
    var lang = "ru";
    try {
      lang = localStorage.getItem("pp-lang") || "ru";
      if (lang !== "en" && lang !== "zh") lang = "ru";
    } catch (e) {}
    if (path === "data/reference-release.json") return loadJsonRaw(path);
    if (lang !== "ru" && path.indexOf(lang + "/") !== 0) {
      // Do not silently substitute a different language for learning content.
      if (/^(?:scenarios|tests)\/|^data\/(?:method|algorithm|npa-|glossary|faq|international-sources|special-conditions)/.test(path)) {
        return loadJsonRaw(lang + "/" + path);
      }
      return loadJsonRaw(lang + "/" + path).catch(function () {
        return loadJsonRaw(path);
      });
    }
    return loadJsonRaw(path);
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

  function currentLang() {
    try {
      var v = localStorage.getItem("pp-lang");
      return v === "en" || v === "zh" ? v : "ru";
    } catch (e) {
      return "ru";
    }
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
    el.innerHTML =
      '<div class="notice danger"><strong>' + escapeHtml(title) + "</strong><p>" +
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

      var setNav = function (open) {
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
      backdrop.addEventListener("click", function () { setNav(false); });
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
      window.addEventListener("resize", function () {
        if (window.innerWidth > 1020 && nav.classList.contains("open")) setNav(false);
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

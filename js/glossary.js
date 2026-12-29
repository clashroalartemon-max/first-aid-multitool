/* Глоссарий: страница терминов и перекрёстные ссылки в методичке. */
(function () {
  "use strict";

  var listEl = document.getElementById("glossary-list");
  var azEl = document.getElementById("glossary-az");
  var searchEl = document.getElementById("glossary-search");
  var countEl = document.getElementById("glossary-count");

  var items = [];
  var letters = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ".split("");
  var letter = "all";
  var query = "";

  function lang() {
    // The catalogue loader uses the saved locale; the document's lang may be
    // applied later when the asynchronous interface dictionary arrives.
    return window.PP && typeof PP.getLang === "function" ? PP.getLang() :
      document.documentElement.getAttribute("lang") || "ru";
  }
  function isEn() {
    return lang() === "en";
  }
  function isZh() {
    return lang() === "zh";
  }
  function tr(text) {
    if (!window.PP_SETTINGS || typeof window.PP_SETTINGS.translate !== "function") return text;
    if (lang() === "ru") return text;
    return window.PP_SETTINGS.translate(text) || text;
  }

  function t_none() {
    if (lang() === "zh") return "没有符合该查询的术语。请尝试其他词语或选择“全部”。";
    return window.PP && PP.t
      ? PP.t("По этому запросу терминов нет. Попробуйте другое слово или выберите «Все».",
             "No terms match this query. Try another word or choose All.")
      : "По этому запросу терминов нет. Попробуйте другое слово или выберите «Все».";
  }

  function norm(s) {
    return String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function mark(text) {
    var safe = esc(text);
    var q = norm(query);
    if (q.length < 2) return safe;
    var lower = safe.toLowerCase().replace(/ё/g, "е");
    var out = "";
    var i = 0;
    var idx;
    while ((idx = lower.indexOf(q, i)) !== -1) {
      out += safe.slice(i, idx) + "<mark>" + safe.slice(idx, idx + q.length) + "</mark>";
      i = idx + q.length;
    }
    return out + safe.slice(i);
  }

  function filtered() {
    return items.filter(function (it) {
      var first = (lang() !== "ru" ? tr(it.term) : it.term).charAt(0).toUpperCase();
      if (letter !== "all" && !isZh() && first !== letter) return false;
      if (!query) return true;
      var aliases = (it.aliases || []).join(" ");
      var hay = norm([
        it.term, aliases, it.definition || "",
        tr(it.term), (it.aliases || []).map(tr).join(" "), tr(it.definition || "")
      ].join(" "));
      return hay.indexOf(norm(query)) !== -1;
    });
  }

  function azLetters() {
    if (isZh()) return [];
    if (lang() === "ru") return letters;
    var out = [];
    items.forEach(function (it) {
      var ch = tr(it.term).charAt(0).toUpperCase();
      if (ch && out.indexOf(ch) === -1) out.push(ch);
    });
    return out.sort();
  }

  function renderAz() {
    if (isZh()) {
      if (azEl) azEl.hidden = true;
      return;
    }
    if (azEl) azEl.hidden = false;
    var present = {};
    var alpha = azLetters();
    items.forEach(function (it) {
      var ch = (lang() !== "ru" ? tr(it.term) : it.term).charAt(0).toUpperCase();
      present[ch] = true;
    });
    azEl.innerHTML = '<button type="button" data-l="all" aria-pressed="' + String(letter === "all") + '" class="' + (letter === "all" ? "is-on" : "") + '">' + (isEn() ? "All" : "Все") + "</button>" +
      alpha.map(function (l) {
        return '<button type="button" data-l="' + l + '"' + (present[l] ? "" : " disabled") +
          ' aria-pressed="' + String(letter === l) + '" class="' + (letter === l ? "is-on" : "") + '">' + l + "</button>";
      }).join("");
  }

  function renderList() {
    var list = filtered();
    if (!list.length) {
      listEl.innerHTML = '<div class="notice"><p>' + t_none() + "</p></div>";
    } else {
      listEl.innerHTML = list.map(function (it) {
        var links = (it.links || []).map(function (l) {
          return '<a href="' + esc(l.href) + '">' + esc(l.label) + "</a>";
        }).join("");
        return (
          '<article class="pp-term" id="g-' + esc(it.id) + '">' +
          "<h3 role=\"heading\" aria-level=\"2\">" + mark(tr(it.term)) + "</h3>" +
          ((it.aliases && it.aliases.length) ? '<div class="pp-term-alias">' + mark(it.aliases.map(tr).join(" · ")) + "</div>" : "") +
          "<p>" + mark(tr(it.definition)) + "</p>" +
          (it.source ? '<div class="pp-term-src">' + (isZh() ? "来源：" : isEn() ? "Source: " : "Источник: ") + mark(tr(it.source)) + "</div>" : "") +
          (links ? '<div class="pp-term-links">' + links + "</div>" : "") +
          "</article>"
        );
      }).join("");
    }
    if (countEl) countEl.textContent = isZh()
      ? "显示 " + list.length + " / " + items.length
      : (isEn() ? "Showing " + list.length + " of " + items.length : "Показано " + list.length + " из " + items.length);
  }

  function render() {
    renderAz();
    renderList();
  }

  azEl && azEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-l]");
    if (!b || b.disabled) return;
    letter = b.getAttribute("data-l");
    // Keep the native buttons in place: replacing the focused control after
    // Enter or Space drops keyboard focus and restarts the tab sequence.
    azEl.querySelectorAll("[data-l]").forEach(function (button) {
      var selected = button.getAttribute("data-l") === letter;
      button.classList.toggle("is-on", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderList();
  });

  if (searchEl) {
    var t;
    searchEl.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () {
        query = searchEl.value.trim();
        renderList();
      }, 120);
    });
  }

  function loadPage() {
    if (!listEl) return;
    PP.loadJson("data/glossary.json")
      .then(function (data) {
        items = (data.items || []).slice().sort(function (a, b) {
          return a.term.localeCompare(b.term, "ru");
        });
        render();
        var hash = location.hash.replace("#g-", "");
        if (hash && document.getElementById("g-" + hash)) {
          document.getElementById("g-" + hash).scrollIntoView({ behavior: "instant", block: "start" });
        }
      })
      .catch(function (err) { PP.renderError(listEl, err); });
  }

  /* ---------- Автоссылки в методичке ---------- */

  var matcher = null;
  var used = {};

  function buildMatcher() {
    var forms = [];
    items.forEach(function (it) {
      var list = [it.term].concat(it.aliases || []);
      list.forEach(function (f) {
        var base = String(f).replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim();
        if (base.length >= 3) forms.push({ text: base, id: it.id });
      });
    });
    forms.sort(function (a, b) { return b.text.length - a.text.length; });
    matcher = forms.map(function (f) {
      var re = new RegExp("(^|[^0-9A-Za-zА-Яа-яЁё])(" + f.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=$|[^0-9A-Za-zА-Яа-яЁё])", "i");
      return { re: re, id: f.id };
    });
  }

  function linkTextNode(node) {
    var text = node.nodeValue;
    if (!text || text.length < 4) return;
    var parent = node.parentNode;
    if (!parent || !/^(P|LI|TD|DD|BLOCKQUOTE|FIGCAPTION)$/.test(parent.tagName)) return;
    if (parent.closest("a") || parent.closest("[data-no-autolink]")) return;

    for (var i = 0; i < matcher.length; i++) {
      var m = matcher[i];
      if (used[m.id]) continue;
      var hit = m.re.exec(text);
      if (!hit) continue;
      var start = hit.index + hit[1].length;
      var value = hit[2];
      var before = text.slice(0, start);
      var after = text.slice(start + value.length);
      var frag = document.createDocumentFragment();
      if (before) frag.appendChild(document.createTextNode(before));
      var a = document.createElement("a");
      a.href = "glossary.html#g-" + m.id;
      a.className = "pp-term-link";
      a.title = lang() === "en" ? "Glossary term" : lang() === "zh" ? "术语表词条" : "Термин в глоссарии";
      a.textContent = value;
      frag.appendChild(a);
      if (after) frag.appendChild(document.createTextNode(after));
      parent.replaceChild(frag, node);
      used[m.id] = true;
      return;
    }
  }

  var pending = [];

  function runAutolink(root) {
    used = {};
    var nodes = [];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(linkTextNode);
  }

  function autolink(root) {
    if (!root) return;
    if (!matcher) { pending.push(root); return; }
    runAutolink(root);
  }

  function ensureGlossary(cb) {
    if (matcher) { cb(); return; }
    PP.loadJson("data/glossary.json")
      .then(function (data) {
        if (!items.length) {
          items = (data.items || []).slice().sort(function (a, b) { return a.term.localeCompare(b.term, "ru"); });
        }
        buildMatcher();
        var queue = pending.splice(0);
        queue.forEach(runAutolink);
        cb();
      })
      .catch(function () {});
  }

  window.PP_GLOSSARY = {
    autolink: autolink,
    ready: ensureGlossary
  };

  loadPage();
  ensureGlossary(function () {});
})();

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
  var catalogState = "loading";
  var catalogInFlight = false;
  var searchTimer;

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
    if (catalogState !== "ready") return;
    var active = document.activeElement;
    var article = active && listEl.contains(active) && active.matches("a[href]") ? active.closest("article") : null;
    var previousLink = article ? { id: article.id, href: active.getAttribute("href") } : null;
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
    if (previousLink) {
      var same = document.getElementById(previousLink.id);
      var link = same && listEl.contains(same) && Array.from(same.querySelectorAll("a[href]")).find(function (a) {
        return a.getAttribute("href") === previousLink.href;
      });
      if (link) link.focus();
      else if (searchEl) searchEl.focus();
    }
  }

  function render() {
    renderAz();
    renderList();
  }

  azEl && azEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-l]");
    if (catalogState !== "ready" || !b || b.disabled) return;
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
    searchEl.addEventListener("input", function () {
      clearTimeout(searchTimer);
      query = searchEl.value.trim();
      searchTimer = setTimeout(renderList, 120);
    });
  }

  function pageCopy(ru, en, zh) {
    return isEn() ? en : isZh() ? zh : ru;
  }

  function setCatalogState(state) {
    catalogState = state;
    listEl.dataset.catalogState = state;
    if (state !== "ready") {
      if (countEl) countEl.textContent = "";
      if (azEl) azEl.hidden = true;
    }
  }

  function loadPage(event) {
    if (!listEl || catalogInFlight) return;
    catalogInFlight = true;
    var retry = event && event.currentTarget;
    setCatalogState("loading");
    if (retry) {
      retry.setAttribute("aria-disabled", "true");
      var pendingNotice = retry.previousElementSibling;
      pendingNotice.setAttribute("role", "status");
      pendingNotice.textContent = pageCopy("Повторная загрузка терминов…", "Retrying term load…", "正在重新加载术语…");
    } else {
      listEl.innerHTML = '<p class="empty" role="status">' + esc(pageCopy("Загрузка терминов…", "Loading terms…", "正在加载术语…")) + "</p>";
    }
    var selected = lang();
    var bundled = Boolean(window.PP_EMBEDDED) || location.pathname.startsWith("/assets/www/");
    var path = !bundled && (selected === "en" || selected === "zh") ? selected + "/data/glossary.json" : "data/glossary.json";
    return PP.loadJson(path).then(function (data) {
      if (!data || !Array.isArray(data.items)) throw new Error("Invalid glossary catalogue");
      var restoreSearch = retry && document.activeElement === retry;
      items = data.items.slice().sort(function (a, b) {
        return a.term.localeCompare(b.term, "ru");
      });
      if (searchEl) query = searchEl.value.trim();
      clearTimeout(searchTimer);
      setCatalogState("ready");
      render();
      var hash = location.hash.replace("#g-", "");
      if (!retry && !query && hash && document.getElementById("g-" + hash)) {
        document.getElementById("g-" + hash).scrollIntoView({ behavior: "instant", block: "start" });
      }
      if (restoreSearch && searchEl) searchEl.focus();
    }).catch(function (err) {
      setCatalogState("error");
      var notice;
      if (retry && retry.isConnected) {
        notice = retry.previousElementSibling;
      } else {
        listEl.replaceChildren();
        var panel = document.createElement("div");
        panel.className = "pp-card";
        notice = document.createElement("div");
        retry = document.createElement("button");
        retry.type = "button";
        retry.id = "glossary-retry";
        retry.className = "btn secondary";
        retry.textContent = pageCopy("Повторить загрузку", "Try loading again", "重新加载");
        retry.addEventListener("click", loadPage);
        panel.append(notice, retry);
        listEl.append(panel);
      }
      notice.setAttribute("role", "alert");
      PP.renderError(notice, err);
      retry.removeAttribute("aria-disabled");
    }).finally(function () { catalogInFlight = false; });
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

  // Standalone catalogue and method cross-links are different consumers.
  // Only the method page needs the historic matcher loader at startup.
  if (listEl) loadPage();
  else ensureGlossary(function () {});
})();

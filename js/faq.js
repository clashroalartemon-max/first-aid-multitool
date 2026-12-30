/* Вопросы и ответы: фильтр, аккордеон, ссылки. */
(function () {
  "use strict";

  function tr3(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  var listEl = document.getElementById("faq-list");
  if (!listEl) return;

  var countEl = document.getElementById("faq-count");
  var searchEl = document.getElementById("faq-search");
  var openBtn = document.getElementById("faq-open");
  var items = [];
  var query = "";
  var catalogState = "loading";
  var catalogInFlight = false;
  var searchTimer;

  function tr(text) {
    if (!window.PP_SETTINGS || typeof window.PP_SETTINGS.translate !== "function") return text;
    var l = document.documentElement.getAttribute("lang") || "ru";
    if (l === "ru") return text;
    var out = window.PP_SETTINGS.translate(text);
    return out || text;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function norm(s) {
    return String(s || "").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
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

  function matched(it) {
    if (!query) return true;
    var hay = [
      it.q, (it.a || []).join(" "), it.category,
      tr(it.q), (it.a || []).map(tr).join(" "), tr(it.category)
    ].join(" ");
    return norm(hay).indexOf(norm(query)) !== -1;
  }

  function updateOpenButton() {
    if (!openBtn) return;
    var details = Array.from(listEl.querySelectorAll("details"));
    var expanded = details.length > 0 && details.every(function (d) { return d.open; });
    openBtn.disabled = details.length === 0;
    openBtn.setAttribute("data-open", expanded ? "1" : "0");
    var label = expanded ? tr3("Свернуть все", "Collapse all", "全部收起") : tr3("Развернуть все", "Expand all", "全部展开");
    if (openBtn.textContent !== label) openBtn.textContent = label;
  }

  function focusBeforeRender() {
    var active = document.activeElement;
    if (active && active === openBtn) return { bulk: true };
    if (!active || !listEl.contains(active)) return null;
    var detail = active.closest("details");
    if (!detail) return null;
    var link = active.matches("a[href]") ? active : null;
    return { id: detail.id, href: link ? link.getAttribute("href") : null };
  }

  function restoreRenderFocus(previous) {
    if (!previous) return;
    if (previous.bulk) {
      if (openBtn.disabled && searchEl) searchEl.focus();
      return;
    }
    var detail = document.getElementById(previous.id);
    var target = null;
    if (detail && listEl.contains(detail)) {
      if (previous.href && detail.open) {
        target = Array.from(detail.querySelectorAll("a[href]")).find(function (a) {
          return a.getAttribute("href") === previous.href;
        });
      }
      if (!target) target = detail.querySelector("summary");
    }
    if (target) target.focus();
    else if (searchEl) searchEl.focus();
  }

  function render() {
    // Search remains editable while the signed catalogue is unavailable,
    // but an uncompleted request is not an empty search result.
    if (catalogState !== "ready") return;
    var previousFocus = focusBeforeRender();
    var previousOpen = new Set(Array.from(listEl.querySelectorAll("details[open]")).map(function (d) { return d.id; }));
    var list = items.filter(matched);
    if (!list.length) {
      listEl.innerHTML = '<div class="notice"><p>По запросу ничего не найдено. Попробуйте другое слово или задайте вопрос на странице обратной связи.</p></div>';
      if (countEl) countEl.textContent = tr3("Найдено: ", "Found: ", "找到：") + "0";
      updateOpenButton();
      restoreRenderFocus(previousFocus);
      return;
    }
    var groups = [];
    list.forEach(function (it) {
      if (groups.indexOf(it.category) === -1) groups.push(it.category);
    });
    var html = "";
    groups.forEach(function (g) {
      html += '<h2 class="pp-section" style="margin:26px 0 10px;font-size:19px">' + esc(tr(g)) + "</h2>";
      list.filter(function (it) { return it.category === g; }).forEach(function (it) {
        var body = (it.a || []).map(function (p) { return "<p>" + mark(tr(p)) + "</p>"; }).join("");
        var links = (it.links || []).map(function (l) {
          return '<a href="' + esc(l.href) + '">' + esc(l.label) + "</a>";
        });
        html +=
          '<details class="pp-acc" id="f-' + esc(it.id) + '">' +
          "<summary>" + mark(tr(it.q)) + "</summary>" +
          '<div class="pp-acc-body">' + body +
          (links.length ? '<div class="pp-term-links">' + links.join("") + "</div>" : "") +
          "</div></details>";
      });
    });
    listEl.innerHTML = html;
    listEl.querySelectorAll("details").forEach(function (d) { if (previousOpen.has(d.id)) d.open = true; });
    updateOpenButton();
    if (countEl) countEl.textContent = tr3("Найдено: ", "Found: ", "找到：") + list.length;
    restoreRenderFocus(previousFocus);
  }

  if (searchEl) {
    searchEl.addEventListener("input", function () {
      clearTimeout(searchTimer);
      query = searchEl.value.trim();
      searchTimer = setTimeout(render, 120);
    });
  }

  if (openBtn) {
    openBtn.addEventListener("click", function () {
      var details = Array.from(listEl.querySelectorAll("details"));
      if (!details.length) return;
      var expanded = details.every(function (d) { return d.open; });
      details.forEach(function (d) { d.open = !expanded; });
      updateOpenButton();
    });
  }

  // Native details toggle does not bubble; capture makes single-question
  // keyboard/pointer toggles update the same action label as bulk changes.
  listEl.addEventListener("toggle", updateOpenButton, true);
  updateOpenButton();

  function setCatalogState(state) {
    catalogState = state;
    listEl.dataset.catalogState = state;
    if (state !== "ready" && countEl) countEl.textContent = "";
  }

  function loadCatalog(event) {
    if (catalogInFlight) return;
    catalogInFlight = true;
    var retry = event && event.currentTarget;
    setCatalogState("loading");
    if (retry) {
      // Retain the same focusable element while a retry is outstanding.
      retry.setAttribute("aria-disabled", "true");
      var pending = retry.previousElementSibling;
      pending.setAttribute("role", "status");
      pending.textContent = tr3("Повторная загрузка вопросов…", "Retrying question load…", "正在重新加载问题…");
    } else {
      listEl.innerHTML = '<p class="empty" role="status">' + esc(tr3("Загрузка вопросов…", "Loading questions…", "正在加载问题…")) + "</p>";
    }
    updateOpenButton();
    var lang = PP.getLang();
    // A selected web language must not silently fall back to another
    // catalogue after a failed signed localized request. Preserve the
    // existing bundled app fallback for older packaged material.
    var bundled = Boolean(window.PP_EMBEDDED) || location.pathname.startsWith("/assets/www/");
    var path = !bundled && (lang === "en" || lang === "zh") ? lang + "/data/faq.json" : "data/faq.json";
    return PP.loadJson(path).then(function (data) {
      if (!data || !Array.isArray(data.items)) throw new Error("Invalid FAQ catalogue");
      var restoreSearch = retry && document.activeElement === retry;
      items = data.items;
      if (searchEl) query = searchEl.value.trim();
      // The successful load will render the latest query itself. A pending
      // input debounce must not replace the new focused result again.
      clearTimeout(searchTimer);
      setCatalogState("ready");
      render();
      var hash = location.hash.replace("#f-", "");
      if (hash && !query) {
        var el = document.getElementById("f-" + hash);
        if (el) {
          el.open = true;
          updateOpenButton();
          if (!retry) el.scrollIntoView({ block: "start" });
        }
      }
      if (restoreSearch && searchEl) searchEl.focus();
    }).catch(function (err) {
      setCatalogState("error");
      var notice;
      if (retry && retry.isConnected) {
        notice = retry.previousElementSibling;
      } else {
        listEl.replaceChildren();
        notice = document.createElement("div");
        retry = document.createElement("button");
        retry.type = "button";
        retry.id = "faq-retry";
        retry.className = "btn secondary";
        retry.textContent = tr3("Повторить загрузку", "Try loading again", "重新加载");
        retry.addEventListener("click", loadCatalog);
        listEl.append(notice, retry);
      }
      notice.setAttribute("role", "alert");
      PP.renderError(notice, err);
      retry.removeAttribute("aria-disabled");
      updateOpenButton();
    }).finally(function () { catalogInFlight = false; });
  }

  loadCatalog();
})();

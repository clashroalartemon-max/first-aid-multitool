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

  function render() {
    var previousOpen = new Set(Array.from(listEl.querySelectorAll("details[open]")).map(function (d) { return d.id; }));
    var list = items.filter(matched);
    if (!list.length) {
      listEl.innerHTML = '<div class="notice"><p>По запросу ничего не найдено. Попробуйте другое слово или задайте вопрос на странице обратной связи.</p></div>';
      if (countEl) countEl.textContent = tr3("Найдено: ", "Found: ", "找到：") + "0";
      updateOpenButton();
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
  }

  if (searchEl) {
    var t;
    searchEl.addEventListener("input", function () {
      clearTimeout(t);
      t = setTimeout(function () { query = searchEl.value.trim(); render(); }, 120);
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

  PP.loadJson("data/faq.json")
    .then(function (data) {
      items = data.items || [];
      render();
      var hash = location.hash.replace("#f-", "");
      if (hash) {
        var el = document.getElementById("f-" + hash);
        if (el) { el.open = true; updateOpenButton(); el.scrollIntoView({ block: "start" }); }
      }
    })
    .catch(function (err) { PP.renderError(listEl, err); });
})();

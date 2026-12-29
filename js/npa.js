(function () {
  "use strict";

  var state = {
    docs: [],
    query: "",
    status: null
  };

  var navEl = document.getElementById("npa-nav");
  var navContents = document.getElementById("npa-contents");
  var navState = document.getElementById("npa-nav-state");
  // The native disclosure avoids moving the legal text below an asynchronously
  // populated mobile contents list. The overview is open by default on wide screens.
  if (navContents && window.matchMedia && !window.matchMedia("(max-width: 980px)").matches) navContents.open = true;
  var contentEl = document.getElementById("npa-content");
  var statusEl = document.getElementById("npa-status");
  var searchEl = document.getElementById("npa-search");
  var clearEl = document.getElementById("npa-clear");

  function t(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  function docAnchor(doc) {
    return doc.id;
  }

  function artAnchor(doc, art) {
    return doc.id + "/" + art.id;
  }

  function renderNav() {
    var html = "";
    state.docs.forEach(function (doc) {
      html += '<li class="nav-doc"><div class="doc-title">' + PP.escapeHtml(doc.shortTitle) + '</div><ul class="doc-arts">';
      doc.articles.forEach(function (art) {
        html +=
          '<li><a href="#' + PP.escapeHtml(artAnchor(doc, art)) + '" data-target="' +
          PP.escapeHtml(artAnchor(doc, art)) + '">' + PP.escapeHtml(art.label) + "</a></li>";
      });
      html += "</ul></li>";
    });
    navEl.innerHTML = html;
    navEl.addEventListener("click", function (e) {
      var a = e.target.closest("a[data-target]");
      if (!a) return;
      var focusArticle = e.isTrusted && e.detail === 0 && document.activeElement === a;
      e.preventDefault();
      var id = a.getAttribute("data-target").replace("/", "-").replace(".", "-");
      var target = document.getElementById("art-" + id);
      if (target) {
        target.scrollIntoView({ block: "start" });
        history.replaceState(null, "", "#" + a.getAttribute("data-target"));
        if (focusArticle) target.querySelector("h3").focus({ preventScroll: true });
      }
    });
  }

  function highlight(text, q) {
    var safe = PP.escapeHtml(text);
    if (!q) return safe;
    var norm = PP.normalizeText(safe);
    var qn = PP.normalizeText(q);
    if (qn.length < 2) return safe;
    var out = "";
    var i = 0;
    var idx;
    while ((idx = norm.indexOf(qn, i)) !== -1) {
      out += safe.slice(i, idx) + "<mark>" + safe.slice(idx, idx + qn.length) + "</mark>";
      i = idx + qn.length;
    }
    return out + safe.slice(i);
  }

  function blockHtml(blk, q) {
    var html = '<div class="blk' + (blk.key ? " key" : "") + '">';
    html += '<span class="lbl">' + PP.escapeHtml(blk.label) + (blk.key ? " · ключевая норма" : "") + "</span>";
    if (blk.kind === "text") {
      var paras = String(blk.text).split("\n").filter(Boolean);
      paras.forEach(function (p) {
        html += "<p>" + highlight(p, q) + "</p>";
      });
    } else if (blk.kind === "list") {
      html += "<ol class=\"plain\">";
      blk.items.forEach(function (it) {
        html += "<li>" + highlight(it, q) + "</li>";
      });
      html += "</ol>";
    } else if (blk.kind === "states") {
      html += "<ol>";
      blk.items.forEach(function (it) {
        html += "<li>" + highlight(it, q) + "</li>";
      });
      html += "</ol>";
    }
    html += "</div>";
    return html;
  }

  function articleMatches(art, q) {
    if (!q) return true;
    var parts = [art.title, art.label];
    (art.blocks || []).forEach(function (b) {
      if (b.text) parts.push(b.text);
      if (b.items) parts.push(b.items.join(" "));
      if (b.label) parts.push(b.label);
    });
    (art.notes || []).forEach(function (n) {
      parts.push(n.title + " " + n.text);
    });
    return PP.normalizeText(parts.join(" ")).indexOf(PP.normalizeText(q)) !== -1;
  }

  function renderContent() {
    var q = state.query;
    var html = "";
    var hits = 0;

    state.docs.forEach(function (doc) {
      var arts = doc.articles.filter(function (a) {
        return articleMatches(a, q);
      });
      if (q && arts.length === 0) return;
      hits += arts.length;

      html += '<section class="npa-doc" id="doc-' + PP.escapeHtml(doc.id) + '">';
      html += '<div class="npa-doc-head"><h2>' + highlight(doc.title, q) + "</h2>";
      html += '<div class="meta">' + highlight(doc.meta, q) + "</div></div>";
      html += '<div class="npa-body">';

      if (doc.source) {
        html +=
          '<p class="search-meta" style="margin-top:0">Источник: <a href="' +
          PP.escapeHtml(doc.source.url) + '" target="_blank" rel="noopener">' +
          PP.escapeHtml(doc.source.label) + "</a></p>";
      }

      if (doc.keyPoints && doc.keyPoints.length) {
        html += '<div class="key-points"><h3>Кратко о главном</h3><ol>';
        doc.keyPoints.forEach(function (k) {
          html += "<li>" + highlight(k, q) + "</li>";
        });
        html += "</ol></div>";
      }

      arts.forEach(function (art) {
        var id = "art-" + artAnchor(doc, art).replace("/", "-").replace(".", "-");
        html += '<article class="article" id="' + PP.escapeHtml(id) + '">';
        html += '<h3 tabindex="-1">' + PP.escapeHtml(art.label) + ". " + highlight(art.title, q) + "</h3>";
        (art.blocks || []).forEach(function (b) {
          html += blockHtml(b, q);
        });
        (art.notes || []).forEach(function (n) {
          html +=
            '<div class="npa-note"><span class="n-title">' + highlight(n.title, q) + "</span>" +
            highlight(n.text, q) + "</div>";
        });
        html += "</article>";
      });

      html += "</div></section>";
    });

    if (!html) {
      html =
        '<div class="notice"><p>' + t("По запросу «", "Nothing found for “", "未找到与“") + PP.escapeHtml(q) +
        t("» совпадений не найдено. Проверьте написание или сократите запрос.</p></div>",
          "”. Check the spelling or shorten the query.</p></div>",
          "”匹配的内容。请检查拼写或缩短查询。</p></div>");
    }
    contentEl.innerHTML = html;

    if (q) {
      statusEl.textContent = t(
        "Найдено разделов: " + hits + ". Совпадения выделены.",
        "Found sections: " + hits + ". Matches are highlighted.",
        "找到分区：" + hits + "。已高亮匹配项。"
      );
    } else {
      statusEl.textContent = "";
    }

    var marks = contentEl.querySelectorAll("mark");
    marks.forEach(function (m) {
      m.classList.add("search-hit");
    });
  }

  function goToHash() {
    var hash = location.hash.slice(1);
    if (!hash) return;
    var id = hash.indexOf("/") === -1 ? "doc-" + hash : "art-" + hash.replace("/", "-").replace(".", "-");
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: "start" });
  }

  function trackActive() {
    var links = Array.prototype.slice.call(navEl.querySelectorAll("a[data-target]"));
    if (!links.length) return;
    var byId = {};
    links.forEach(function (a) {
      byId["art-" + a.getAttribute("data-target").replace("/", "-").replace(".", "-")] = a;
    });
    var arts = Array.prototype.slice.call(contentEl.querySelectorAll("[id^='art-']"));
    function update() {
      var current = null;
      arts.forEach(function (art) {
        if (art.getBoundingClientRect().top <= 120) current = art.id;
      });
      if (!current) current = arts.length ? arts[0].id : null;
      links.forEach(function (a) {
        a.classList.toggle("active", byId[current] === a);
      });
    }

    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  PP.loadJson("data/npa-list.json")
    .then(function (list) {
      return Promise.all(
        list.items
          .slice()
          .sort(function (a, b) {
            return (a.order || 0) - (b.order || 0);
          })
          .map(function (it) {
            return PP.loadJson(it.file);
          })
      );
    })
    .then(function (docs) {
      state.docs = docs;
      renderNav();
      if (navState) navState.hidden = true;
      renderContent();
      goToHash();
      trackActive();
    })
    .catch(function (err) {
      if (navState) navState.textContent = t("Не удалось загрузить данные.", "Failed to load data.", "无法加载数据。");
      PP.renderError(contentEl, err);
    });

  var searchTimer;
  function onSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.query = searchEl.value.trim();
      renderContent();
    }, 150);
  }
  searchEl.addEventListener("input", onSearch);
  searchEl.addEventListener("keyup", onSearch);
  searchEl.addEventListener("change", onSearch);

  clearEl.addEventListener("click", function () {
    searchEl.value = "";
    state.query = "";
    renderContent();
    searchEl.focus();
  });
})();

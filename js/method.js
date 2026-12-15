(function () {
  "use strict";

  function tr3(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  var state = {
    index: null,
    articles: {},
    current: null,
    query: "",
    reviewFindings: [],
    reviewUnavailable: false
  };

  var listEl = document.getElementById("method-list");
  var contentEl = document.getElementById("method-content");
  var statusEl = document.getElementById("method-status");
  var searchEl = document.getElementById("method-search");
  var clearEl = document.getElementById("method-clear");
  var introEl = document.getElementById("method-intro");

  function norm(s) {
    return PP.normalizeText(s);
  }

  function renderList() {
    var html = "";
    var lastGroup = "";
    state.index.articles.forEach(function (a) {
      if (a.group !== lastGroup) {
        html += '<li><div class="grp">' + PP.escapeHtml(a.group) + "</div></li>";
        lastGroup = a.group;
      }
      html +=
        '<li><a href="#' + PP.escapeHtml(a.id) + '" data-art="' + PP.escapeHtml(a.id) + '">' +
        PP.escapeHtml(a.title) + "</a></li>";
    });
    listEl.innerHTML = html;
  }

  function articleText(a) {
    var parts = [a.title, a.lead, (a.tags || []).join(" ")];
    (a.sections || []).forEach(function (s) {
      parts.push(s.heading || "");
      (s.paras || []).forEach(function (p) {
        parts.push(p);
      });
      (s.list || []).forEach(function (l) {
        parts.push(l);
      });
      if (s.table) {
        parts.push((s.table.head || []).join(" "));
        (s.table.rows || []).forEach(function (r) {
          parts.push(r.join(" "));
        });
      }
      (s.subsections || []).forEach(function (ss) {
        parts.push(ss.heading || "");
        (ss.paras || []).forEach(function (p) {
          parts.push(p);
        });
        (ss.list || []).forEach(function (l) {
          parts.push(l);
        });
      });
    });
    return norm(parts.join(" "));
  }

  function highlight(text) {
    var safe = PP.escapeHtml(text);
    var q = state.query;
    if (!q || norm(q).length < 2) return safe;
    var n = PP.normalizeText(safe);
    var qn = norm(q);
    var out = "";
    var i = 0;
    var idx;
    while ((idx = n.indexOf(qn, i)) !== -1) {
      out += safe.slice(i, idx) + "<mark>" + safe.slice(idx, idx + qn.length) + "</mark>";
      i = idx + qn.length;
    }
    return out + safe.slice(i);
  }

  function sectionHtml(s) {
    var html = "";
    if (s.heading) html += "<h2>" + highlight(s.heading) + "</h2>";
    (s.paras || []).forEach(function (p) {
      html += "<p>" + highlight(p) + "</p>";
    });
    if (s.list) {
      html += "<ul>";
      s.list.forEach(function (l) {
        html += "<li>" + highlight(l) + "</li>";
      });
      html += "</ul>";
    }
    if (s.table) {
      html += "<table><thead><tr>";
      s.table.head.forEach(function (h) {
        html += "<th>" + highlight(h) + "</th>";
      });
      html += "</tr></thead><tbody>";
      s.table.rows.forEach(function (r) {
        html += "<tr>";
        r.forEach(function (c) {
          html += "<td>" + highlight(c) + "</td>";
        });
        html += "</tr>";
      });
      html += "</tbody></table>";
    }
    (s.subsections || []).forEach(function (ss) {
      if (ss.heading) html += "<h3>" + highlight(ss.heading) + "</h3>";
      (ss.paras || []).forEach(function (p) {
        html += "<p>" + highlight(p) + "</p>";
      });
      if (ss.list) {
        html += "<ul>";
        ss.list.forEach(function (l) {
          html += "<li>" + highlight(l) + "</li>";
        });
        html += "</ul>";
      }
    });
    if (s.figure) {
      html +=
        '<figure><img src="' + PP.escapeHtml(s.figure.src) + '" alt="' + PP.escapeHtml(s.figure.caption || "") +
        '"><figcaption>' + highlight(s.figure.caption || "") + "</figcaption></figure>";
    }
    return html;
  }

  function reviewNotice(article) {
    if (state.reviewUnavailable) {
      return '<aside class="notice medical-review-notice" role="note"><p><strong>' +
        tr3("Статус экспертной проверки недоступен", "Expert review status unavailable", "专家审核状态不可用") +
        '</strong></p><p>' +
        tr3("Не удалось загрузить реестр проверки. До подтверждения статуса не рассматривайте этот раздел как полностью проверенный.", "The review register could not be loaded. Do not treat this section as fully reviewed until its status is confirmed.", "无法加载审核登记表。在确认状态前，请勿将本节视为已完成全面审核。") +
        '</p></aside>';
    }
    var entry = state.index.articles.find(function (item) { return item.id === article.id; });
    var file = entry && entry.file;
    var pending = state.reviewFindings.filter(function (finding) {
      return finding.status === "review_required" && Array.isArray(finding.paths) && finding.paths.indexOf(file) !== -1;
    });
    if (!pending.length) return "";
    var critical = pending.some(function (finding) { return finding.priority === "critical"; });
    return '<aside class="notice medical-review-notice" role="note"><p><strong>' +
      (critical
        ? tr3("Критически важный вопрос ожидает экспертной проверки", "A critical issue is awaiting expert review", "一项关键问题正在等待专家审核")
        : tr3("Раздел ожидает экспертной проверки", "This section is awaiting expert review", "本节正在等待专家审核")) +
      '</strong></p><p>' +
      tr3("В реестре качества отмечены формулировки, которые ещё не проверены квалифицированными специалистами. До завершения проверки не рассматривайте спорные фрагменты как подтверждённую инструкцию.", "The quality register flags statements that have not yet been reviewed by qualified specialists. Until review is complete, do not treat the flagged passages as validated instructions.", "质量登记表标记了尚未由合格专家审核的表述。在审核完成前，请勿将相关内容视为已验证的操作指南。") +
      '</p></aside>';
  }

  function renderArticle(a) {
    var html = '<article class="article-page">';
    html += reviewNotice(a);
    html += '<div class="pp-actions no-print" style="margin-bottom:10px"><button class="btn ghost" type="button" data-print="1">Печать статьи</button></div>';
    html += "<h2 class=\"article-title\">" + highlight(a.title) + "</h2>";
    html += '<p class="a-lead">' + highlight(a.lead) + "</p>";
    (a.sections || []).forEach(function (s) {
      html += sectionHtml(s);
    });
    if (a.sources && a.sources.length) {
      html += '<div class="a-sources"><div class="src-title">Источники и связанные разделы</div><ul>';
      a.sources.forEach(function (s) {
        html += '<li><a href="' + PP.escapeHtml(s.href) + '">' + PP.escapeHtml(s.label) + "</a></li>";
      });
      html += "</ul></div>";
    }
    html += "</article>";
    contentEl.innerHTML = html;
    if (window.PP_GLOSSARY) window.PP_GLOSSARY.autolink(contentEl);
  }

  function renderAll() {
    var q = state.query;
    if (q && norm(q).length >= 2) {
      var found = state.index.articles.filter(function (a) {
        var full = state.articles[a.id];
        return full && articleText(full).indexOf(norm(q)) !== -1;
      });
      if (!found.length) {
        contentEl.innerHTML =
          '<div class="notice"><p>' + tr3("По запросу «", "Nothing found for “", "未找到与“") + PP.escapeHtml(q) +
          tr3("» совпадений в методичке не найдено.</p></div>",
              "” in the handbook.</p></div>",
              "”匹配的教学材料。</p></div>");
        statusEl.textContent = tr3("Ничего не найдено.", "Nothing found.", "未找到内容。");
        return;
      }
      var html = '<p class="search-meta">' + tr3("Найдено статей: ", "Articles found: ", "找到文章：") + found.length + "</p>";
      found.forEach(function (a) {
        var full = state.articles[a.id];
        html += '<article class="article-page" style="margin-bottom:16px">' + reviewNotice(a) +
          '<h2 class="article-title" style="font-size:21px">' + highlight(full.title) + "</h2>";
        html += '<p class="a-lead">' + highlight(full.lead) + "</p>";
        var shown = 0;
        (full.sections || []).forEach(function (s) {
          var blocks = [];
          (s.paras || []).forEach(function (p) {
            blocks.push("<p>" + highlight(p) + "</p>");
          });
          (s.list || []).forEach(function (l) {
            blocks.push("<li>" + highlight(l) + "</li>");
          });
          var joined = blocks.join("");
          if (norm(s.heading || "").indexOf(norm(q)) !== -1 || norm(joined).indexOf(norm(q)) !== -1) {
            if (s.heading) html += "<h2>" + highlight(s.heading) + "</h2>";
            html += joined.indexOf("<li>") === 0 ? "<ul>" + joined + "</ul>" : joined;
            shown++;
          }
        });
        if (!shown) {
          html += "<p>" + highlight(full.sections[0] ? full.sections[0].paras[0] || "" : "") + "</p>";
        }
        html +=
          '<p style="margin-top:12px"><a class="btn ghost" href="#' + PP.escapeHtml(full.id) +
          '" data-art="' + PP.escapeHtml(full.id) + '">Открыть статью полностью</a></p></article>';
      });
      contentEl.innerHTML = html;
      if (window.PP_GLOSSARY) window.PP_GLOSSARY.autolink(contentEl);
      statusEl.textContent = "Найдено статей: " + found.length + ". Совпадения выделены.";
      return;
    }

    var cur = state.current || state.index.articles[0].id;
    var art = state.articles[cur];
    if (art) {
      renderArticle(art);
      statusEl.textContent = "";
    }
  }

  function openArticle(id) {
    if (!state.articles[id]) return;
    state.current = id;
    state.query = "";
    searchEl.value = "";
    renderAll();
    listEl.querySelectorAll("a").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-art") === id);
    });
    if (window.matchMedia("(max-width: 980px)").matches && sideEl && toggleEl) {
      sideEl.classList.remove("is-open");
      toggleEl.setAttribute("aria-expanded", "false");
      toggleEl.textContent = tr3("Показать", "Show", "显示");
    }
    history.replaceState(null, "", "#" + id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  var t;
  searchEl.addEventListener("input", function () {
    clearTimeout(t);
    t = setTimeout(function () {
      state.query = searchEl.value.trim();
      renderAll();
    }, 150);
  });

  clearEl.addEventListener("click", function () {
    state.query = "";
    searchEl.value = "";
    openArticle(state.current || state.index.articles[0].id);
    searchEl.focus();
  });

  var sideEl = document.querySelector(".method-side");
  var toggleEl = document.getElementById("method-toggle");
  if (sideEl && toggleEl) {
    toggleEl.addEventListener("click", function () {
      var open = sideEl.classList.toggle("is-open");
      toggleEl.setAttribute("aria-expanded", open ? "true" : "false");
      toggleEl.textContent = open ? tr3("Скрыть", "Hide", "隐藏") : tr3("Показать", "Show", "显示");
    });
  }

  document.addEventListener("click", function (e) {
    var pr = e.target.closest("[data-print]");
    if (pr) { window.print(); return; }
    var a = e.target.closest("[data-art]");
    if (a) {
      e.preventDefault();
      openArticle(a.getAttribute("data-art"));
    }
  });

  PP.loadJson("data/method-index.json")
    .then(function (index) {
      state.index = index;
      if (introEl && index.intro) introEl.textContent = index.intro;
      return Promise.all([
        Promise.all(index.articles.map(function (a) {
          return PP.loadJson(a.file).then(function (full) {
            state.articles[a.id] = full;
          });
        })),
        PP.loadJson("data/medical-review.json").then(function (registry) {
          if (!registry || !Array.isArray(registry.findings)) throw new Error("Invalid medical review register");
          state.reviewFindings = registry.findings;
        }).catch(function () {
          state.reviewUnavailable = true;
        })
      ]);
    })
    .then(function () {
      renderList();
      var hash = location.hash.slice(1);
      var startId = state.articles[hash] ? hash : state.index.articles[0].id;
      state.current = startId;
      renderAll();
      listEl.querySelectorAll("a").forEach(function (a) {
        a.classList.toggle("active", a.getAttribute("data-art") === startId);
      });
    })
    .catch(function (err) {
      PP.renderError(contentEl, err);
    });
})();

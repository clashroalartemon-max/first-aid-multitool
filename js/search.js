(function () {
  "use strict";

  var src = { npa: [], method: [], alg: [] };
  var loaded = false;

  var qEl = document.getElementById("site-q");
  var resEl = document.getElementById("site-results");
  var statusEl = document.getElementById("site-status");
  var fNpa = document.getElementById("f-npa");
  var fMethod = document.getElementById("f-method");
  var fAlg = document.getElementById("f-alg");

  function norm(s) {
    return PP.normalizeText(s);
  }

  function snippet(text, q) {
    var flat = String(text || "").replace(/\s+/g, " ").trim();
    var idx = norm(flat).indexOf(norm(q));
    var start = Math.max(0, idx - 90);
    var chunk = (start > 0 ? "… " : "") + flat.slice(start, start + 260) + (flat.length > start + 260 ? " …" : "");
    var safe = PP.escapeHtml(chunk);
    var n = PP.normalizeText(safe);
    var qn = norm(q);
    var out = "";
    var i = 0;
    var p;
    while ((p = n.indexOf(qn, i)) !== -1) {
      out += safe.slice(i, p) + "<mark>" + safe.slice(p, p + qn.length) + "</mark>";
      i = p + qn.length;
    }
    return out + safe.slice(i);
  }

  function collectNpa(doc) {
    var items = [];
    doc.articles.forEach(function (art) {
      var text = [art.title];
      (art.blocks || []).forEach(function (b) {
        if (b.text) text.push(b.text);
        if (b.items) text.push(b.items.join(" "));
      });
      (art.notes || []).forEach(function (n) {
        text.push(n.title + ". " + n.text);
      });
      items.push({
        group: doc.shortTitle,
        title: doc.shortTitle + ", " + art.label + ". " + art.title,
        text: text.join(" "),
        href: "npa.html#" + doc.id + "/" + art.id
      });
    });
    if (doc.keyPoints) {
      items.push({
        group: doc.shortTitle,
        title: doc.shortTitle + ": кратко о главном",
        text: doc.keyPoints.join(" "),
        href: "npa.html#" + doc.id
      });
    }
    return items;
  }

  function collectMethod(idx, full) {
    var text = [full.title, full.lead, (full.tags || []).join(" ")];
    (full.sections || []).forEach(function (s) {
      text.push(s.heading || "");
      (s.paras || []).forEach(function (p) {
        text.push(p);
      });
      (s.list || []).forEach(function (l) {
        text.push(l);
      });
      if (s.table) (s.table.rows || []).forEach(function (r) {
        text.push(r.join(" "));
      });
      (s.subsections || []).forEach(function (ss) {
        text.push(ss.heading || "");
        (ss.paras || []).forEach(function (p) {
          text.push(p);
        });
        (ss.list || []).forEach(function (l) {
          text.push(l);
        });
      });
    });
    return {
      group: "Методичка",
      title: idx.title,
      text: text.join(" "),
      href: "method.html#" + idx.id
    };
  }

  function loadAll() {
    if (loaded) return Promise.resolve();
    return PP.loadJson("data/npa-list.json")
      .then(function (list) {
        return Promise.all(
          list.items.map(function (it) {
            return PP.loadJson(it.file);
          })
        );
      })
      .then(function (docs) {
        docs.forEach(function (d) {
          src.npa = src.npa.concat(collectNpa(d));
        });
        return PP.loadJson("data/method-index.json");
      })
      .then(function (idx) {
        return Promise.all(
          idx.articles.map(function (a) {
            return PP.loadJson(a.file).then(function (full) {
              src.method.push(collectMethod(a, full));
            });
          })
        );
      })
      .then(function () {
        return PP.loadJson("data/algorithm.json");
      })
      .then(function (alg) {
        alg.nodes.forEach(function (n) {
          src.alg.push({
            group: "Алгоритм",
            title: "Пункт " + n.num + ". " + n.short,
            text: [n.short, n.full, (n.how || []).join(" ")].join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        loaded = true;
      });
  }

  function run() {
    var q = qEl.value.trim();
    if (!q || norm(q).length < 2) {
      resEl.innerHTML = "";
      statusEl.textContent = "Введите не менее двух символов.";
      return;
    }
    var pool = [];
    if (fNpa.checked) pool = pool.concat(src.npa);
    if (fMethod.checked) pool = pool.concat(src.method);
    if (fAlg.checked) pool = pool.concat(src.alg);

    var hits = pool.filter(function (it) {
      return norm(it.text).indexOf(norm(q)) !== -1;
    });

    if (!hits.length) {
      resEl.innerHTML =
        '<div class="notice"><p>По запросу «' + PP.escapeHtml(q) +
        "» ничего не найдено. Попробуйте изменить формулировку или проверьте написание.</p></div>";
      statusEl.textContent = "Найдено: 0.";
      return;
    }

    var html = "";
    hits.slice(0, 60).forEach(function (h) {
      html += '<div class="search-hit-block"><div class="sh-title"><a href="' + PP.escapeHtml(h.href) + '">' +
        PP.escapeHtml(h.title) + "</a></div>" +
        '<div class="sh-ctx">' + snippet(h.text, q) + "</div></div>";
    });
    resEl.innerHTML = html;
    statusEl.textContent = "Найдено: " + hits.length + (hits.length > 60 ? " (показаны первые 60)" : "") + ".";
  }

  var t;
  qEl.addEventListener("input", function () {
    clearTimeout(t);
    t = setTimeout(run, 220);
  });
  [fNpa, fMethod, fAlg].forEach(function (c) {
    c.addEventListener("change", run);
  });

  loadAll()
    .then(function () {
      statusEl.textContent = "Введите не менее двух символов.";
      var preset = PP.query("q");
      if (preset) {
        qEl.value = preset;
        run();
      }
    })
    .catch(function (err) {
      PP.renderError(resEl, err);
    });
})();
